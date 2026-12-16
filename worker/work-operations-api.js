import { requireProjectAccess } from './auth.js';

const ASSIGNMENT_FIELDS = [
  'assignment_id','assigned_to','title','description','instructions','priority','due_at',
  'related_farmer_id','related_farm_id','related_plot_id','form_schema_id','form_schema_version',
];
const PRIORITIES = new Set(['LOW','NORMAL','HIGH','URGENT']);
const ACTIVITY_TYPES = new Set(['VISIT','FARMER','FARM','PLOT','SURVEY','OBSERVATION','EVIDENCE','OTHER']);

export async function handleWorkOperationsApi(request, env, context, url) {
  const path = url.pathname;
  if (!path.startsWith('/api/v1/work/')) return null;
  const projectId = url.searchParams.get('project_id') || request.headers.get('X-Project-ID');
  if (!projectId) return json({ error: 'project_id_required' }, 400);

  const capabilitiesCollection = path === '/api/v1/work/capabilities';
  const teamMembersCollection = path === '/api/v1/work/team-members';
  const assignmentCollection = path === '/api/v1/work/assignments';
  const assignmentMatch = path.match(/^\/api\/v1\/work\/assignments\/([^/]+)(?:\/(activities|submissions))?$/);
  const reviewMatch = path.match(/^\/api\/v1\/work\/submissions\/([^/]+)\/review$/);
  if (!capabilitiesCollection && !teamMembersCollection && !assignmentCollection && !assignmentMatch && !reviewMatch) return json({ error: 'not_found' }, 404);

  const permission = capabilitiesCollection ? 'read'
    : teamMembersCollection ? 'manage'
    : request.method === 'GET' ? 'read'
    : reviewMatch ? 'review'
    : assignmentCollection && request.method === 'POST' ? 'manage'
    : assignmentMatch?.[2] === 'activities' || assignmentMatch?.[2] === 'submissions' ? 'write'
    : 'read';
  const access = await requireProjectAccess(context, projectId, env, permission);
  if (!access.ok) return withCors(access.response);

  if (capabilitiesCollection && request.method === 'GET') return getWorkCapabilities(env, context, projectId);
  if (teamMembersCollection && request.method === 'GET') return listAssignableTeamMembers(env, context, projectId);
  if (assignmentCollection && request.method === 'GET') return listAssignments(env, context, url, projectId);
  if (assignmentCollection && request.method === 'POST') return createAssignment(request, env, context, projectId);
  if (assignmentMatch) {
    const assignmentId = decodeURIComponent(assignmentMatch[1]);
    const child = assignmentMatch[2];
    if (!child && request.method === 'GET') return getAssignment(env, context, projectId, assignmentId);
    if (child === 'activities' && request.method === 'GET') return listActivities(env, context, projectId, assignmentId);
    if (child === 'activities' && request.method === 'POST') return createActivity(request, env, context, projectId, assignmentId);
    if (child === 'submissions' && request.method === 'GET') return listSubmissions(env, context, projectId, assignmentId);
    if (child === 'submissions' && request.method === 'POST') return createSubmission(request, env, context, projectId, assignmentId);
  }
  if (reviewMatch && request.method === 'POST') return reviewSubmission(request, env, context, projectId, decodeURIComponent(reviewMatch[1]));
  return json({ error: 'method_not_allowed' }, 405);
}

async function getWorkCapabilities(env, context, projectId) {
  const membership = ['OWNER', 'ADMIN'].includes(context.role)
    ? { role: context.role }
    : await findProjectMember(env, projectId, context.userId);
  if (!membership) return json({ error: 'forbidden' }, 403);
  const role = membership.role;
  return json({
    role,
    canManageAssignments: ['OWNER', 'ADMIN', 'MANAGER'].includes(role),
    canReviewSubmissions: ['OWNER', 'ADMIN', 'MANAGER', 'REVIEWER'].includes(role),
    canViewTeamAssignments: ['OWNER', 'ADMIN', 'MANAGER', 'REVIEWER'].includes(role),
  });
}

async function listAssignableTeamMembers(env, context, projectId) {
  // Assignment creation accepts active FIELD_AGENT and MANAGER project members.
  // Return only display-safe fields; do not expose email or phone in this picker.
  const { results } = await env.DB.prepare(
    "SELECT pm.user_id, u.name, pm.role FROM project_members pm INNER JOIN users u ON u.id = pm.user_id AND u.organization_id = ? WHERE pm.project_id = ? AND pm.status = 'ACTIVE' AND u.status = 'ACTIVE' AND pm.role IN ('FIELD_AGENT','MANAGER') ORDER BY u.name COLLATE NOCASE, pm.user_id"
  ).bind(context.organizationId, projectId).all();
  return json({ data: results || [] });
}

async function listAssignments(env, context, url, projectId) {
  const member = ['OWNER','ADMIN'].includes(context.role) ? null : await findProjectMember(env, projectId, context.userId);
  // Keep list visibility consistent with canViewAssignment: field agents see
  // only their own work; managers and reviewers may see the project team.
  // VIEWER has project-level read access to other resources, but no Work
  // assignment visibility, so do not expose the team list to that role.
  if (member && !['FIELD_AGENT', 'MANAGER', 'REVIEWER'].includes(member.role)) {
    return json({ error: 'forbidden' }, 403);
  }
  const forcedAssignee = member?.role === 'FIELD_AGENT' ? context.userId : null;
  const assignee = forcedAssignee || url.searchParams.get('assigned_to');
  const status = url.searchParams.get('status');
  const clauses = ['organization_id = ?', 'project_id = ?'];
  const values = [context.organizationId, projectId];
  if (assignee) { clauses.push('assigned_to = ?'); values.push(assignee); }
  if (status) { clauses.push('status = ?'); values.push(status); }
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit') || 50), 1), 100);
  values.push(limit);
  const { results } = await env.DB.prepare(`SELECT * FROM work_assignments WHERE ${clauses.join(' AND ')} ORDER BY CASE status WHEN 'RETURNED' THEN 0 WHEN 'ASSIGNED' THEN 1 WHEN 'IN_PROGRESS' THEN 2 WHEN 'SUBMITTED' THEN 3 ELSE 4 END, due_at IS NULL, due_at, updated_at DESC LIMIT ?`).bind(...values).all();
  return json({ data: results || [], limit });
}

async function getAssignment(env, context, projectId, assignmentId) {
  const row = await findAssignment(env, context, projectId, assignmentId);
  if (!row || !(await canViewAssignment(env, context, projectId, row))) return json({ error: 'not_found' }, 404);
  return json(row);
}

async function createAssignment(request, env, context, projectId) {
  const parsed = await parseJson(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.value;
  const unknown = Object.keys(body).find(key => !ASSIGNMENT_FIELDS.includes(key));
  if (unknown) return json({ error: 'field_not_allowed', field: unknown }, 400);
  for (const field of ['assigned_to','title']) if (typeof body[field] !== 'string' || !body[field].trim()) return json({ error: 'missing_field', field }, 400);
  if (body.title.length > 200) return json({ error: 'field_too_long', field: 'title' }, 400);
  const priority = body.priority || 'NORMAL';
  if (!PRIORITIES.has(priority)) return json({ error: 'invalid_priority' }, 422);
  const key = idempotencyKey(request);
  if (!key) return json({ error: 'idempotency_key_required' }, 400);
  const replay = await env.DB.prepare('SELECT * FROM work_assignments WHERE organization_id = ? AND project_id = ? AND idempotency_key = ? LIMIT 1').bind(context.organizationId, projectId, key).first();
  if (replay) return json(replay, 200);
  const assignee = await findProjectMember(env, projectId, body.assigned_to);
  if (!assignee || !['FIELD_AGENT','MANAGER'].includes(assignee.role)) return json({ error: 'assignee_not_active_field_member' }, 422);
  const referenceError = await validateReferences(env, context, projectId, body);
  if (referenceError) return json({ error: referenceError }, 422);
  const id = String(body.assignment_id || crypto.randomUUID());
  const now = new Date().toISOString();
  const values = {
    assignment_id: id, organization_id: context.organizationId, project_id: projectId,
    assigned_to: body.assigned_to, title: body.title.trim(), description: body.description || null,
    instructions: body.instructions || null, priority, due_at: body.due_at || null,
    status: 'ASSIGNED', related_farmer_id: body.related_farmer_id || null,
    related_farm_id: body.related_farm_id || null, related_plot_id: body.related_plot_id || null,
    form_schema_id: body.form_schema_id || null, form_schema_version: body.form_schema_version || null,
    version: 1, created_by: context.userId, updated_by: context.userId,
    device_id: request.headers.get('X-Device-ID') || null, idempotency_key: key, created_at: now, updated_at: now,
  };
  const columns = Object.keys(values);
  try {
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO work_assignments (${columns.join(',')}) VALUES (${columns.map(() => '?').join(',')})`).bind(...columns.map(k => values[k])),
      audit(env.DB, context, projectId, 'WORK_ASSIGNMENT', id, 'CREATE', { assigned_to: body.assigned_to, priority }),
    ]);
  } catch (error) {
    if (/unique|constraint/i.test(String(error?.message || error))) return json({ error: 'conflict' }, 409);
    return json({ error: 'assignment_create_failed' }, 500);
  }
  return json(values, 201);
}

async function createActivity(request, env, context, projectId, assignmentId) {
  const assignment = await findAssignment(env, context, projectId, assignmentId);
  if (!assignment) return json({ error: 'not_found' }, 404);
  const actorMembership = ['OWNER','ADMIN'].includes(context.role) ? null : await findProjectMember(env, projectId, context.userId);
  if (context.userId !== assignment.assigned_to && !['OWNER','ADMIN'].includes(context.role) && actorMembership?.role !== 'MANAGER') return json({ error: 'assignment_not_owned' }, 403);
  if (!['ASSIGNED','IN_PROGRESS','RETURNED'].includes(assignment.status)) return json({ error: 'assignment_not_editable', status: assignment.status }, 409);
  const parsed = await parseJson(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.value;
  const key = idempotencyKey(request);
  if (!key) return json({ error: 'idempotency_key_required' }, 400);
  const replay = await env.DB.prepare('SELECT * FROM work_assignment_activities WHERE organization_id = ? AND project_id = ? AND idempotency_key = ? LIMIT 1').bind(context.organizationId, projectId, key).first();
  if (replay) return json(replay, 200);
  const type = body.activity_type || 'OTHER';
  if (!ACTIVITY_TYPES.has(type) || typeof body.title !== 'string' || !body.title.trim()) return json({ error: 'invalid_activity' }, 422);
  const refs = {
    related_farmer_id: body.related_farmer_id || assignment.related_farmer_id,
    related_farm_id: body.related_farm_id || assignment.related_farm_id,
    related_plot_id: body.related_plot_id || assignment.related_plot_id,
    survey_id: body.survey_id || null,
  };
  const referenceError = await validateReferences(env, context, projectId, refs);
  if (referenceError) return json({ error: referenceError }, 422);
  const evidenceIds = Array.isArray(body.evidence_ids) ? body.evidence_ids : [];
  if (evidenceIds.some(id => typeof id !== 'string') || evidenceIds.length > 50) return json({ error: 'invalid_evidence_ids' }, 422);
  if (evidenceIds.length) {
    const placeholders = evidenceIds.map(() => '?').join(',');
    const { results } = await env.DB.prepare(`SELECT evidence_id FROM evidence WHERE organization_id = ? AND project_id = ? AND evidence_id IN (${placeholders})`).bind(context.organizationId, projectId, ...evidenceIds).all();
    if ((results || []).length !== new Set(evidenceIds).size) return json({ error: 'evidence_reference_not_found' }, 422);
  }
  const id = String(body.activity_id || crypto.randomUUID());
  const now = new Date().toISOString();
  const values = {
    activity_id: id, organization_id: context.organizationId, project_id: projectId,
    assignment_id: assignmentId, activity_type: type, title: body.title.trim(),
    notes: body.notes || null, payload_json: JSON.stringify(body.payload || {}),
    ...refs, evidence_ids_json: JSON.stringify(evidenceIds),
    occurred_at: body.occurred_at || now, actor_id: context.userId,
    device_id: request.headers.get('X-Device-ID') || null, idempotency_key: key, created_at: now,
  };
  const columns = Object.keys(values);
  try {
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO work_assignment_activities (${columns.join(',')}) SELECT ${columns.map(k => '?').join(',')} WHERE EXISTS (SELECT 1 FROM work_assignments WHERE assignment_id = ? AND organization_id = ? AND project_id = ? AND status IN ('ASSIGNED','IN_PROGRESS','RETURNED'))`).bind(...columns.map(k => values[k]), assignmentId, context.organizationId, projectId),
      env.DB.prepare(`UPDATE work_assignments SET status = 'IN_PROGRESS', version = version + 1, updated_by = ?, updated_at = ? WHERE assignment_id = ? AND organization_id = ? AND project_id = ? AND status IN ('ASSIGNED','IN_PROGRESS','RETURNED')`).bind(context.userId, now, assignmentId, context.organizationId, projectId),
      audit(env.DB, context, projectId, 'WORK_ASSIGNMENT', assignmentId, 'ACTIVITY_RECORDED', { activity_id: id }),
    ]);
  } catch { return json({ error: 'activity_create_failed' }, 500); }
  return json(values, 201);
}

async function createSubmission(request, env, context, projectId, assignmentId) {
  const assignment = await findAssignment(env, context, projectId, assignmentId);
  if (!assignment) return json({ error: 'not_found' }, 404);
  if (context.userId !== assignment.assigned_to) return json({ error: 'assignment_not_owned' }, 403);
  if (!['IN_PROGRESS','RETURNED'].includes(assignment.status)) return json({ error: 'assignment_not_submittable', status: assignment.status }, 409);
  const parsed = await parseJson(request);
  if (!parsed.ok) return parsed.response;
  const key = idempotencyKey(request);
  if (!key) return json({ error: 'idempotency_key_required' }, 400);
  const replay = await env.DB.prepare('SELECT * FROM work_submissions WHERE organization_id = ? AND project_id = ? AND idempotency_key = ? LIMIT 1').bind(context.organizationId, projectId, key).first();
  if (replay) return json(replay, 200);
  const { results: activities } = await env.DB.prepare('SELECT * FROM work_assignment_activities WHERE organization_id = ? AND project_id = ? AND assignment_id = ? ORDER BY occurred_at, created_at').bind(context.organizationId, projectId, assignmentId).all();
  if (!activities?.length) return json({ error: 'submission_requires_activity' }, 422);
  const evidenceIds = [...new Set(activities.flatMap(row => { try { return JSON.parse(row.evidence_ids_json || '[]'); } catch { return []; } }))];
  const id = String(parsed.value.submission_id || crypto.randomUUID());
  const now = new Date().toISOString();
  const values = {
    submission_id: id, organization_id: context.organizationId, project_id: projectId,
    assignment_id: assignmentId, submitted_by: context.userId, status: 'SUBMITTED',
    summary: parsed.value.summary || null, activity_snapshot_json: JSON.stringify(activities),
    evidence_ids_json: JSON.stringify(evidenceIds), idempotency_key: key, submitted_at: now, created_at: now,
  };
  const columns = Object.keys(values);
  try {
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO work_submissions (${columns.join(',')}) SELECT ${columns.map(k => '?').join(',')} WHERE EXISTS (SELECT 1 FROM work_assignments WHERE assignment_id = ? AND organization_id = ? AND project_id = ? AND status IN ('IN_PROGRESS','RETURNED'))`).bind(...columns.map(k => values[k]), assignmentId, context.organizationId, projectId),
      env.DB.prepare(`UPDATE work_assignments SET status = 'SUBMITTED', version = version + 1, updated_by = ?, updated_at = ? WHERE assignment_id = ? AND organization_id = ? AND project_id = ? AND status IN ('IN_PROGRESS','RETURNED')`).bind(context.userId, now, assignmentId, context.organizationId, projectId),
      audit(env.DB, context, projectId, 'WORK_SUBMISSION', id, 'SUBMITTED', { assignment_id: assignmentId }),
    ]);
  } catch { return json({ error: 'submission_create_failed' }, 500); }
  return json(values, 201);
}

async function reviewSubmission(request, env, context, projectId, submissionId) {
  const parsed = await parseJson(request);
  if (!parsed.ok) return parsed.response;
  const decision = parsed.value.decision;
  const reason = typeof parsed.value.reason === 'string' ? parsed.value.reason.trim() : '';
  if (!['ACCEPT','RETURN'].includes(decision) || (decision === 'RETURN' && !reason)) return json({ error: 'review_decision_invalid' }, 422);
  const key = idempotencyKey(request);
  if (!key) return json({ error: 'idempotency_key_required' }, 400);
  const replay = await env.DB.prepare('SELECT * FROM work_review_decisions WHERE organization_id = ? AND project_id = ? AND idempotency_key = ? LIMIT 1').bind(context.organizationId, projectId, key).first();
  if (replay) return json(replay, 200);
  const submission = await env.DB.prepare('SELECT * FROM work_submissions WHERE submission_id = ? AND organization_id = ? AND project_id = ? LIMIT 1').bind(submissionId, context.organizationId, projectId).first();
  if (!submission) return json({ error: 'not_found' }, 404);
  if (submission.submitted_by === context.userId) return json({ error: 'self_review_not_allowed' }, 403);
  if (submission.status !== 'SUBMITTED') return json({ error: 'submission_already_reviewed' }, 409);
  const assignment = await findAssignment(env, context, projectId, submission.assignment_id);
  if (!assignment) return json({ error: 'assignment_not_found' }, 404);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const next = decision === 'ACCEPT' ? 'ACCEPTED' : 'RETURNED';
  const values = {
    decision_id: id, organization_id: context.organizationId, project_id: projectId,
    submission_id: submissionId, assignment_id: submission.assignment_id,
    reviewer_id: context.userId, decision, reason: reason || null,
    idempotency_key: key, decided_at: now, created_at: now,
  };
  const columns = Object.keys(values);
  try {
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO work_review_decisions (${columns.join(',')}) SELECT ${columns.map(() => '?').join(',')} WHERE EXISTS (SELECT 1 FROM work_submissions WHERE submission_id = ? AND organization_id = ? AND project_id = ? AND status = 'SUBMITTED' AND submitted_by != ?)`).bind(...columns.map(k => values[k]), submissionId, context.organizationId, projectId, context.userId),
      env.DB.prepare('UPDATE work_submissions SET status = ? WHERE submission_id = ? AND organization_id = ? AND project_id = ? AND status = \'SUBMITTED\'').bind(next, submissionId, context.organizationId, projectId),
      env.DB.prepare('UPDATE work_assignments SET status = ?, version = version + 1, updated_by = ?, updated_at = ? WHERE assignment_id = ? AND organization_id = ? AND project_id = ? AND status = \'SUBMITTED\'').bind(next, context.userId, now, submission.assignment_id, context.organizationId, projectId),
      audit(env.DB, context, projectId, 'WORK_SUBMISSION', submissionId, decision, { assignment_id: submission.assignment_id, reason: reason || null }),
    ]);
  } catch { return json({ error: 'review_save_failed' }, 500); }
  return json(values, 201);
}

async function listActivities(env, context, projectId, assignmentId) {
  const assignment = await findAssignment(env, context, projectId, assignmentId);
  if (!assignment || !(await canViewAssignment(env, context, projectId, assignment))) return json({ error: 'not_found' }, 404);
  const { results } = await env.DB.prepare('SELECT * FROM work_assignment_activities WHERE organization_id = ? AND project_id = ? AND assignment_id = ? ORDER BY occurred_at, created_at').bind(context.organizationId, projectId, assignmentId).all();
  return json({ data: results || [] });
}

async function listSubmissions(env, context, projectId, assignmentId) {
  const assignment = await findAssignment(env, context, projectId, assignmentId);
  if (!assignment || !(await canViewAssignment(env, context, projectId, assignment))) return json({ error: 'not_found' }, 404);
  const { results } = await env.DB.prepare('SELECT * FROM work_submissions WHERE organization_id = ? AND project_id = ? AND assignment_id = ? ORDER BY submitted_at DESC').bind(context.organizationId, projectId, assignmentId).all();
  const submissions = results || [];
  for (const submission of submissions) {
    const { results: decisions } = await env.DB.prepare(
      'SELECT decision_id,submission_id,reviewer_id,decision,reason,decided_at FROM work_review_decisions WHERE organization_id = ? AND project_id = ? AND submission_id = ? ORDER BY decided_at DESC'
    ).bind(context.organizationId, projectId, submission.submission_id).all();
    submission.review_decisions = decisions || [];
  }
  return json({ data: submissions });
}

async function findAssignment(env, context, projectId, assignmentId) {
  return env.DB.prepare('SELECT * FROM work_assignments WHERE assignment_id = ? AND organization_id = ? AND project_id = ? LIMIT 1').bind(assignmentId, context.organizationId, projectId).first();
}

async function canViewAssignment(env, context, projectId, assignment) {
  if (assignment.assigned_to === context.userId || ['OWNER','ADMIN'].includes(context.role)) return true;
  const member = await findProjectMember(env, projectId, context.userId);
  return member?.role === 'MANAGER' || member?.role === 'REVIEWER';
}

async function findProjectMember(env, projectId, userId) {
  return env.DB.prepare("SELECT user_id, role, status FROM project_members WHERE project_id = ? AND user_id = ? AND status = 'ACTIVE' LIMIT 1").bind(projectId, userId).first();
}

async function validateReferences(env, context, projectId, refs) {
  const checks = [
    ['related_farmer_id','farmers','farmer_id'],
    ['related_farm_id','farms','farm_id'],
    ['related_plot_id','plots','plot_id'],
    ['survey_id','surveys','survey_id'],
  ];
  for (const [field, table, id] of checks) {
    if (!refs[field]) continue;
    const row = await env.DB.prepare(`SELECT ${id} FROM ${table} WHERE ${id} = ? AND organization_id = ? AND project_id = ? LIMIT 1`).bind(refs[field], context.organizationId, projectId).first();
    if (!row) return 'linked_record_not_found';
  }
  if (refs.form_schema_id) {
    const schema = await env.DB.prepare('SELECT schema_id FROM survey_schemas WHERE schema_id = ? AND version = ? AND organization_id = ? AND (project_id IS NULL OR project_id = ?) LIMIT 1').bind(refs.form_schema_id, Number(refs.form_schema_version), context.organizationId, projectId).first();
    if (!schema) return 'form_schema_not_found';
  }
  return null;
}

function idempotencyKey(request) {
  const value = request.headers.get('Idempotency-Key')?.trim();
  return value && value.length <= 200 ? value : null;
}

function audit(db, context, projectId, type, id, action, detail) {
  return db.prepare('INSERT INTO audit_log (entity_type, entity_id, action, actor_id, organization_id, project_id, device_id, detail_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(type, id, action, context.userId, context.organizationId, projectId, context.deviceId || null, JSON.stringify(detail || {}));
}

async function parseJson(request) {
  try {
    const value = await request.json();
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, response: json({ error: 'invalid_json_object' }, 400) };
    return { ok: true, value };
  } catch { return { ok: false, response: json({ error: 'invalid_json' }, 400) }; }
}

function json(value, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } });
}

function withCors(response) {
  const headers = new Headers(response.headers);
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Project-ID, Idempotency-Key, X-Device-ID');
  return new Response(response.body, { status: response.status, headers });
}
