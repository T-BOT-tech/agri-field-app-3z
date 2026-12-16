// Durable local Work operations store and dedicated API outbox.
// Work records are separate from the generic entity sync queue because the
// Worker exposes a lifecycle API (assignment -> activity -> submission -> review).
import { db } from './database';
import { getApiBaseUrl } from './api-config';
import { getAuthToken, getProjectId, getDeviceId } from './session';

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS work_assignments_cache (
    assignment_id TEXT PRIMARY KEY, payload_json TEXT NOT NULL,
    cached_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS work_activities_local (
    activity_id TEXT PRIMARY KEY, assignment_id TEXT NOT NULL,
    payload_json TEXT NOT NULL, sync_status TEXT NOT NULL DEFAULT 'PENDING'
      CHECK (sync_status IN ('PENDING','SYNCED','BLOCKED')),
    idempotency_key TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS work_submissions_local (
    submission_id TEXT PRIMARY KEY, assignment_id TEXT NOT NULL,
    payload_json TEXT NOT NULL, sync_status TEXT NOT NULL DEFAULT 'PENDING'
      CHECK (sync_status IN ('PENDING','SYNCED','BLOCKED')),
    idempotency_key TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS work_reviews_cache (
    decision_id TEXT PRIMARY KEY, submission_id TEXT NOT NULL,
    payload_json TEXT NOT NULL, cached_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS work_outbox (
    outbox_id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity_type TEXT NOT NULL CHECK (entity_type IN ('ACTIVITY','SUBMISSION')),
    entity_id TEXT NOT NULL, assignment_id TEXT NOT NULL,
    payload_json TEXT NOT NULL, idempotency_key TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PROCESSING','SYNCED','BLOCKED')),
    attempts INTEGER NOT NULL DEFAULT 0, next_attempt_at TEXT, last_error TEXT,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS idx_work_outbox_status_order ON work_outbox(status, outbox_id)',
  'CREATE INDEX IF NOT EXISTS idx_work_outbox_assignment ON work_outbox(assignment_id, status, outbox_id)',
  'CREATE INDEX IF NOT EXISTS idx_work_activity_assignment ON work_activities_local(assignment_id, created_at)',
  'CREATE INDEX IF NOT EXISTS idx_work_submission_assignment ON work_submissions_local(assignment_id, created_at)',
];

function makeId(prefix) {
  const bytes = Array.from({ length: 16 }, () => Math.floor(Math.random() * 256));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.map(value => value.toString(16).padStart(2, '0')).join('');
  return `${prefix}-${hex}`;
}
const now = () => new Date().toISOString();
const parse = value => { try { return JSON.parse(value); } catch { return null; } };

async function ensureSchema() {
  await db.initialize();
  await db._run(async database => {
    await database.execAsync('CREATE TABLE IF NOT EXISTS work_local_schema (version INTEGER NOT NULL)');
    const current = await database.getFirstAsync('SELECT version FROM work_local_schema LIMIT 1');
    const version = Number(current?.version || 0);
    if (version < 1) {
      await database.withExclusiveTransactionAsync(async txn => {
        for (const statement of SCHEMA) await txn.execAsync(statement);
        await txn.runAsync('DELETE FROM work_local_schema');
        await txn.runAsync('INSERT INTO work_local_schema (version) VALUES (2)');
      });
    } else {
      if (version < 2) {
        try { await database.execAsync('ALTER TABLE work_outbox ADD COLUMN next_attempt_at TEXT'); } catch (error) {
          if (!String(error?.message || error).toLowerCase().includes('duplicate column')) throw error;
        }
        await database.runAsync('UPDATE work_local_schema SET version=2');
      }
      // Recover operations interrupted by app termination while a request was in flight.
      await database.runAsync("UPDATE work_outbox SET status='PENDING', updated_at=? WHERE status='PROCESSING'", now());
    }
  });
}

async function request(path, { method = 'GET', body, idempotencyKey } = {}) {
  const [token, projectId, deviceId] = await Promise.all([getAuthToken(), getProjectId(), getDeviceId()]);
  if (!token) throw Object.assign(new Error('missing_auth_token'), { status: 401 });
  if (!projectId) throw new Error('missing_project_id');
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${token}`,
      'X-Project-ID': String(projectId),
      ...(deviceId ? { 'X-Device-ID': String(deviceId) } : {}),
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let data = null;
  try { data = await response.json(); } catch {}
  if (!response.ok) throw Object.assign(new Error(data?.error || `work_api_error_${response.status}`), { status: response.status, detail: data });
  return data;
}

export async function getWorkCapabilities() {
  const data = await request('/api/v1/work/capabilities');
  return {
    role: data?.role || null,
    canManageAssignments: data?.canManageAssignments === true,
    canReviewSubmissions: data?.canReviewSubmissions === true,
    canViewTeamAssignments: data?.canViewTeamAssignments === true,
  };
}

export async function listWorkTeamMembers() {
  const data = await request('/api/v1/work/team-members');
  return Array.isArray(data?.data) ? data.data : [];
}

export async function createWorkAssignment(input) {
  if (!input?.assigned_to?.trim() || !input?.title?.trim()) throw new Error('work_assignment_fields_required');
  await ensureSchema();
  const payload = {
    assigned_to: input.assigned_to.trim(), title: input.title.trim(),
    description: input.description?.trim() || null, instructions: input.instructions?.trim() || null,
    priority: input.priority || 'NORMAL', due_at: input.due_at || null,
    related_farmer_id: input.related_farmer_id || null,
    related_farm_id: input.related_farm_id || null,
    related_plot_id: input.related_plot_id || null,
    form_schema_id: input.form_schema_id || null,
    form_schema_version: input.form_schema_version || null,
  };
  return request('/api/v1/work/assignments', {
    method: 'POST', body: payload, idempotencyKey: makeId('work-assignment-key'),
  });
}

export async function refreshWorkAssignments({ status, limit = 100 } = {}) {
  await ensureSchema();
  const params = new URLSearchParams({ limit: String(limit) });
  if (status) params.set('status', status);
  const data = await request(`/api/v1/work/assignments?${params.toString()}`);
  const assignments = Array.isArray(data?.data) ? data.data : [];
  const timestamp = now();
  await db._run(database => database.withExclusiveTransactionAsync(async txn => {
    for (const assignment of assignments) {
      if (!assignment?.assignment_id) continue;
      await txn.runAsync(
        `INSERT INTO work_assignments_cache (assignment_id,payload_json,cached_at) VALUES (?,?,?)
         ON CONFLICT(assignment_id) DO UPDATE SET payload_json=excluded.payload_json,cached_at=excluded.cached_at`,
        String(assignment.assignment_id), JSON.stringify(assignment), timestamp,
      );
    }
  }));
  return assignments;
}

export async function listLocalWorkAssignments() {
  await ensureSchema();
  return db._run(async database => (await database.getAllAsync(
    'SELECT payload_json,cached_at FROM work_assignments_cache ORDER BY cached_at DESC'
  )).map(row => ({ ...parse(row.payload_json), cached_at: row.cached_at })).filter(row => row.assignment_id));
}

export async function listLocalWorkReferences({ farmerId } = {}) {
  await ensureSchema();
  return db._run(async database => {
    const farmers = await database.getAllAsync(
      'SELECT farmer_id,first_name,last_name,phone_number FROM farmers WHERE deleted_at IS NULL ORDER BY first_name,last_name LIMIT 200'
    );
    const farms = await database.getAllAsync(
      `SELECT DISTINCT f.farm_id,f.farm_name,f.local_reference FROM farms f
       ${farmerId ? 'INNER JOIN farmer_farms ff ON ff.farm_id=f.farm_id AND ff.farmer_id=? AND ff.valid_to IS NULL' : ''}
       ORDER BY f.updated_at DESC LIMIT 200`,
      ...(farmerId ? [String(farmerId)] : []),
    );
    const plots = await database.getAllAsync(
      `SELECT DISTINCT p.plot_id,p.farmer_id,p.plot_name,p.plot_code,p.primary_crop FROM plots p
       ${farmerId ? 'LEFT JOIN farm_plots fp ON fp.plot_id=p.plot_id AND fp.valid_to IS NULL LEFT JOIN farmer_farms ff ON ff.farm_id=fp.farm_id AND ff.farmer_id=? AND ff.valid_to IS NULL WHERE (p.farmer_id=? OR ff.farm_id IS NOT NULL)' : ''}
       ORDER BY p.updated_at DESC LIMIT 200`,
      ...(farmerId ? [String(farmerId), String(farmerId)] : []),
    );
    const surveys = await database.getAllAsync(
      `SELECT survey_id,farmer_id,plot_id,created_at FROM surveys ${farmerId ? 'WHERE farmer_id=?' : ''} ORDER BY created_at DESC LIMIT 200`,
      ...(farmerId ? [String(farmerId)] : []),
    );
    const evidence = await database.getAllAsync(
      "SELECT evidence_id,entity_type,entity_id,evidence_type,captured_at FROM evidence_queue WHERE status='UPLOADED' ORDER BY captured_at DESC LIMIT 200"
    );
    return { farmers, farms, plots, surveys, evidence };
  });
}

export async function listLocalWorkRecords(assignmentId) {
  await ensureSchema();
  return db._run(async database => {
    const [activities, submissions, outbox] = await Promise.all([
      database.getAllAsync('SELECT * FROM work_activities_local WHERE assignment_id=? ORDER BY created_at', String(assignmentId)),
      database.getAllAsync('SELECT * FROM work_submissions_local WHERE assignment_id=? ORDER BY created_at', String(assignmentId)),
      database.getAllAsync('SELECT * FROM work_outbox WHERE assignment_id=? ORDER BY outbox_id', String(assignmentId)),
    ]);
    return {
      activities: activities.map(row => ({ ...row, ...parse(row.payload_json) })),
      submissions: submissions.map(row => ({ ...row, ...parse(row.payload_json) })),
      outbox,
    };
  });
}

export async function recordWorkActivity(assignmentId, input) {
  if (!assignmentId || !input?.title?.trim()) throw new Error('work_activity_invalid');
  await ensureSchema();
  const activityId = input.activity_id || makeId('activity');
  const key = input.idempotency_key || makeId('work-activity-key');
  const timestamp = input.occurred_at || now();
  const payload = {
    activity_id: activityId, activity_type: input.activity_type || 'OTHER',
    title: input.title.trim(), notes: input.notes || null, payload: input.payload || {},
    related_farmer_id: input.related_farmer_id || null, related_farm_id: input.related_farm_id || null,
    related_plot_id: input.related_plot_id || null, survey_id: input.survey_id || null,
    evidence_ids: Array.isArray(input.evidence_ids) ? input.evidence_ids : [], occurred_at: timestamp,
  };
  await db._run(database => database.withExclusiveTransactionAsync(async txn => {
    await txn.runAsync(
      'INSERT INTO work_activities_local (activity_id,assignment_id,payload_json,sync_status,idempotency_key,created_at,updated_at) VALUES (?,?,?,\'PENDING\',?,?,?)',
      String(activityId), String(assignmentId), JSON.stringify(payload), key, timestamp, timestamp,
    );
    await txn.runAsync(
      'INSERT INTO work_outbox (entity_type,entity_id,assignment_id,payload_json,idempotency_key,status,attempts,created_at,updated_at) VALUES (\'ACTIVITY\',?,?,?, ?,\'PENDING\',0,?,?)',
      String(activityId), String(assignmentId), JSON.stringify(payload), key, timestamp, timestamp,
    );
  }));
  return { ...payload, assignment_id: String(assignmentId), sync_status: 'PENDING', idempotency_key: key };
}

export async function createWorkSubmission(assignmentId, { summary = '' } = {}) {
  if (!assignmentId) throw new Error('work_assignment_required');
  await ensureSchema();
  const submissionId = makeId('submission');
  const key = makeId('work-submission-key');
  const timestamp = now();
  return db._run(database => database.withExclusiveTransactionAsync(async txn => {
    const activities = await txn.getAllAsync(
      'SELECT payload_json FROM work_activities_local WHERE assignment_id=? ORDER BY created_at',
      String(assignmentId),
    );
    if (!activities.length) throw new Error('work_submission_requires_activity');
    const payload = {
      submission_id: submissionId, summary: String(summary || ''),
      activity_snapshot: activities.map(row => parse(row.payload_json)).filter(Boolean),
      evidence_ids: [...new Set(activities.flatMap(row => parse(row.payload_json)?.evidence_ids || []))],
    };
    await txn.runAsync(
      'INSERT INTO work_submissions_local (submission_id,assignment_id,payload_json,sync_status,idempotency_key,created_at,updated_at) VALUES (?,?,?,\'PENDING\',?,?,?)',
      submissionId, String(assignmentId), JSON.stringify(payload), key, timestamp, timestamp,
    );
    await txn.runAsync(
      'INSERT INTO work_outbox (entity_type,entity_id,assignment_id,payload_json,idempotency_key,status,attempts,created_at,updated_at) VALUES (\'SUBMISSION\',?,?,?, ?,\'PENDING\',0,?,?)',
      submissionId, String(assignmentId), JSON.stringify(payload), key, timestamp, timestamp,
    );
    return { ...payload, assignment_id: String(assignmentId), sync_status: 'PENDING', idempotency_key: key };
  }));
}

export async function syncWorkOutbox({ onAuthRequired } = {}) {
  await ensureSchema();
  const pending = await db._run(database => database.getAllAsync(
    'SELECT * FROM work_outbox WHERE status IN (\'PENDING\',\'PROCESSING\') AND (next_attempt_at IS NULL OR next_attempt_at <= ?) ORDER BY outbox_id', now()
  ));
  const results = [];
  for (const item of pending) {
    if (item.entity_type === 'SUBMISSION') {
      const blocker = await db._run(database => database.getFirstAsync(
        'SELECT outbox_id FROM work_outbox WHERE assignment_id=? AND entity_type=\'ACTIVITY\' AND status!=\'SYNCED\' AND outbox_id<? LIMIT 1',
        item.assignment_id, item.outbox_id,
      ));
      if (blocker) continue;
    }
    const timestamp = now();
    await db._run(database => database.runAsync(
      'UPDATE work_outbox SET status=\'PROCESSING\',updated_at=? WHERE outbox_id=?',
      timestamp, item.outbox_id,
    ));
    try {
      const route = item.entity_type === 'ACTIVITY'
        ? `/api/v1/work/assignments/${encodeURIComponent(item.assignment_id)}/activities`
        : `/api/v1/work/assignments/${encodeURIComponent(item.assignment_id)}/submissions`;
      const response = await request(route, { method: 'POST', body: parse(item.payload_json), idempotencyKey: item.idempotency_key });
      await db._run(database => database.withExclusiveTransactionAsync(async txn => {
        await txn.runAsync('UPDATE work_outbox SET status=\'SYNCED\',last_error=NULL,next_attempt_at=NULL,updated_at=? WHERE outbox_id=?', now(), item.outbox_id);
        const table = item.entity_type === 'ACTIVITY' ? 'work_activities_local' : 'work_submissions_local';
        await txn.runAsync(`UPDATE ${table} SET sync_status=\'SYNCED\',updated_at=? WHERE ${item.entity_type === 'ACTIVITY' ? 'activity_id' : 'submission_id'}=?`, now(), item.entity_id);
      }));
      results.push({ outboxId: item.outbox_id, status: 'SYNCED', response });
    } catch (error) {
      if (error.status === 401) {
        await db._run(database => database.runAsync('UPDATE work_outbox SET status=\'PENDING\',last_error=?,next_attempt_at=?,updated_at=? WHERE outbox_id=?', 'auth_required', now(), now(), item.outbox_id));
        if (onAuthRequired) await onAuthRequired();
        break;
      }
      const permanent = [400,403,404,409,422].includes(error.status);
      const nextStatus = permanent ? 'BLOCKED' : 'PENDING';
      await db._run(database => database.withExclusiveTransactionAsync(async txn => {
        await txn.runAsync('UPDATE work_outbox SET status=?,attempts=attempts+1,last_error=?,next_attempt_at=?,updated_at=? WHERE outbox_id=?', nextStatus, String(error.message || error).slice(0,500), permanent ? null : new Date(Date.now() + Math.min(3600000, 15000 * (2 ** Math.min(item.attempts || 0, 8)))).toISOString(), now(), item.outbox_id);
        const table = item.entity_type === 'ACTIVITY' ? 'work_activities_local' : 'work_submissions_local';
        await txn.runAsync(`UPDATE ${table} SET sync_status=?,updated_at=? WHERE ${item.entity_type === 'ACTIVITY' ? 'activity_id' : 'submission_id'}=?`, permanent ? 'BLOCKED' : 'PENDING', now(), item.entity_id);
      }));
      results.push({ outboxId: item.outbox_id, status: nextStatus, error: String(error.message || error) });
    }
  }
  return results;
}

export async function reviewWorkSubmission(submissionId, decision, reason = '') {
  if (!submissionId || !['ACCEPT','RETURN'].includes(decision)) throw new Error('work_review_invalid');
  if (decision === 'RETURN' && !String(reason).trim()) throw new Error('work_review_reason_required');
  const key = makeId('work-review-key');
  const result = await request(`/api/v1/work/submissions/${encodeURIComponent(submissionId)}/review`, {
    method: 'POST', idempotencyKey: key, body: { decision, reason: String(reason || '').trim() || null },
  });
  return result;
}

export async function listWorkSubmissions(assignmentId) {
  if (!assignmentId) throw new Error('work_assignment_required');
  const data = await request(`/api/v1/work/assignments/${encodeURIComponent(assignmentId)}/submissions`);
  return Array.isArray(data?.data) ? data.data : [];
}
