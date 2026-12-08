import { derivePlotRisk, normalizePlotGeometry, parseSurveyEvidenceManifest, sha256Hex, surveyProofV2Payload, validateSurveyAnswers, validateSurveyAnswerProjection } from '@agri-field/shared';
import { requireProjectAccess } from './auth.js';
import { EVIDENCE_REJECTION_MANIFEST_GUARD_SQL } from './lib/evidence-review-sql.js';
import { buildSurveyConflictBatch } from './lib/survey-conflict-batch.js';
import { validateFarmSyncResource } from './farm-operations-api.js';

const EVIDENCE_TYPES = new Set(['PHOTO', 'VIDEO', 'DOCUMENT', 'GPS', 'SIGNATURE', 'OTHER']);
const CONFLICT_STATUSES = new Set(['OPEN', 'ACCEPTED', 'REJECTED', 'MERGED', 'APPLIED']);
const ENTITY_TABLES = {
  FARMER: { table: 'farmers', id: 'farmer_id' },
  PLOT: { table: 'plots', id: 'plot_id' },
  SURVEY: { table: 'surveys', id: 'survey_id' },
};
const MAX_EVIDENCE_BYTES = 25 * 1024 * 1024;
const SAFE_EVIDENCE_CONTENT_TYPES = new Set([
  'image/jpeg', 'image/png', 'image/webp',
  'video/mp4', 'video/webm',
  'application/pdf', 'text/plain', 'application/json',
  'application/octet-stream',
]);
const EVIDENCE_EXTENSIONS = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
  'video/mp4': 'mp4', 'video/webm': 'webm',
  'application/pdf': 'pdf', 'text/plain': 'txt',
  'application/json': 'json', 'application/octet-stream': 'bin',
};
const MAX_SURVEY_EVIDENCE_TOTAL_BYTES = 100 * 1024 * 1024;
const SHA256_RE = /^[a-f0-9]{64}$/i;

export async function handleEvidenceConflictApi(request, env, context, url) {
  if (url.pathname.startsWith('/api/v1/evidence')) return handleEvidence(request, env, context, url);
  if (url.pathname.startsWith('/api/v1/conflicts')) return handleConflicts(request, env, context, url);
  if (url.pathname.startsWith('/api/v1/audit')) return handleAudit(request, env, context, url);
  return null;
}

function evidenceBucket(env) {
  return env.EVIDENCE || null;
}

async function handleEvidence(request, env, context, url) {
  const match = url.pathname.match(/^\/api\/v1\/evidence(?:\/([^/]+)(?:\/(upload|download))?)?$/);
  if (!match) return json({ error: 'not_found' }, 404);
  const id = match[1];
  const action = match[2];
  const projectId = url.searchParams.get('project_id') || request.headers.get('X-Project-ID');
  if (!projectId) return json({ error: 'project_id_required' }, 400);
  // Evidence status transitions are review actions; binary uploads and metadata
  // creation remain write actions for field agents and project managers.
  const permission = request.method === 'GET'
    ? 'read'
    : request.method === 'PUT' && id && !action
      ? 'review'
      : 'write';
  const access = await requireProjectAccess(context, projectId, env, permission);
  if (!access.ok) return withCors(access.response);

  if (request.method === 'GET' && action === 'download' && id) return downloadEvidence(env, context, projectId, id);
  if (request.method === 'PUT' && action === 'upload' && id) return uploadEvidence(request, env, context, projectId, id);

  if (request.method === 'GET') {
    if (id) {
      const row = await getEvidence(env, context, projectId, id);
      return row ? json(row) : json({ error: 'not_found' }, 404);
    }
    const limit = Math.min(Math.max(Number(url.searchParams.get('limit') || 50), 1), 100);
    const offset = Math.max(Number(url.searchParams.get('offset') || 0), 0);
    const entityType = url.searchParams.get('entity_type');
    const entityId = url.searchParams.get('entity_id');
    const clauses = ['organization_id = ?', 'project_id = ?'];
    const binds = [context.organizationId, projectId];
    if (entityType) { clauses.push('entity_type = ?'); binds.push(entityType); }
    if (entityId) { clauses.push('entity_id = ?'); binds.push(entityId); }
    const { results } = await env.DB.prepare(`SELECT * FROM evidence WHERE ${clauses.join(' AND ')} ORDER BY created_at DESC, evidence_id DESC LIMIT ? OFFSET ?`).bind(...binds, limit, offset).all();
    return json({ data: results || [], limit, offset });
  }

  if (request.method === 'POST' && !id) {
    const parsed = await parseJson(request);
    if (!parsed.ok) return parsed.response;
    const body = parsed.value;
    for (const field of ['entity_type', 'entity_id', 'evidence_type', 'storage_key', 'content_hash']) {
      if (body[field] === undefined || body[field] === null || body[field] === '') return json({ error: 'missing_field', field }, 400);
    }
    const entityType = String(body.entity_type).toUpperCase();
    if (!ENTITY_TABLES[entityType]) return json({ error: 'invalid_entity_type' }, 400);
    if (!EVIDENCE_TYPES.has(String(body.evidence_type).toUpperCase())) return json({ error: 'invalid_evidence_type' }, 400);
    const contentHash = String(body.content_hash).toLowerCase();
    if (!SHA256_RE.test(contentHash)) return json({ error: 'invalid_content_hash' }, 400);
    const evidenceId = String(body.evidence_id || crypto.randomUUID());
    const storageKey = normalizeEvidenceKey(body.storage_key, context.organizationId, projectId, evidenceId);
    if (!storageKey) return json({ error: 'invalid_storage_key' }, 400);
    const existingById = await env.DB.prepare(`SELECT * FROM evidence WHERE evidence_id = ? AND organization_id = ? AND project_id = ? LIMIT 1`)
      .bind(evidenceId, context.organizationId, projectId).first();
    if (existingById) {
      const sameProvenance = existingById.entity_type === entityType &&
        existingById.entity_id === String(body.entity_id) &&
        existingById.evidence_type === String(body.evidence_type).toUpperCase() &&
        existingById.content_hash === contentHash;
      if (!sameProvenance) return json({ error: 'evidence_id_conflict' }, 409);
      return json(existingById, 200);
    }
    if (!(await entityBelongsToProject(env, context, projectId, entityType, String(body.entity_id)))) return json({ error: 'entity_not_found' }, 404);
    const existingByHash = await env.DB.prepare(`SELECT evidence_id, entity_type, entity_id FROM evidence WHERE organization_id = ? AND content_hash = ? LIMIT 1`)
      .bind(context.organizationId, contentHash).first();
    if (existingByHash) return json({ error: 'evidence_content_conflict' }, 409);
    const deviceId = request.headers.get('X-Device-ID') || null;
    const now = new Date().toISOString();
    const values = [evidenceId, context.organizationId, projectId, entityType, String(body.entity_id), String(body.evidence_type).toUpperCase(), storageKey, contentHash, body.captured_at || null, context.userId, deviceId, body.latitude ?? null, body.longitude ?? null, body.accuracy_meters ?? null, JSON.stringify(body.metadata || {}), 'PENDING', now, now];
    try {
      const insert = env.DB.prepare(`INSERT INTO evidence (evidence_id, organization_id, project_id, entity_type, entity_id, evidence_type, storage_key, content_hash, captured_at, captured_by, device_id, latitude, longitude, accuracy_meters, metadata_json, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(...values);
      await env.DB.batch([insert, auditStatement(env.DB, context, projectId, evidenceId, 'CREATE', { entity_type: entityType, entity_id: body.entity_id, device_id: deviceId })]);
    } catch (err) {
      if (/unique|constraint/i.test(String(err?.message || err))) return json({ error: 'evidence_conflict' }, 409);
      return json({ error: 'create_failed' }, 500);
    }
    return json(await getEvidence(env, context, projectId, evidenceId), 201);
  }

  if (request.method === 'PUT' && id) {
    const parsed = await parseJson(request); if (!parsed.ok) return parsed.response;
    const status = String(parsed.value.status || '').toUpperCase();
    if (!['PENDING', 'VERIFIED', 'REJECTED'].includes(status)) return json({ error: 'invalid_status' }, 400);
    const current = await env.DB.prepare(`SELECT evidence_id, status, uploaded_at FROM evidence WHERE evidence_id = ? AND organization_id = ? AND project_id = ? LIMIT 1`).bind(id, context.organizationId, projectId).first();
    if (!current) return json({ error: 'not_found' }, 404);
    if (current.status !== 'PENDING' && status !== current.status) return json({ error: 'evidence_status_locked', status: current.status }, 409);
    if (!current.uploaded_at && status !== 'PENDING') return json({ error: 'evidence_not_uploaded' }, 409);
    const now = new Date().toISOString();
    const mutation = env.DB.prepare(`UPDATE evidence SET status = ?, updated_at = ? WHERE evidence_id = ? AND organization_id = ? AND project_id = ? AND status = 'PENDING' ${EVIDENCE_REJECTION_MANIFEST_GUARD_SQL}`).bind(status, now, id, context.organizationId, projectId, status);
    const results = await env.DB.batch([mutation, auditStatement(env.DB, context, projectId, id, 'STATUS_UPDATE', { from: current.status, to: status, device_id: request.headers.get('X-Device-ID') || null }, true)]);
    if (!results[0]?.meta?.changes) return json({ error: 'evidence_status_conflict' }, 409);
    return json({ evidence_id: id, status });
  }
  return json({ error: 'method_not_allowed' }, 405);
}

async function entityBelongsToProject(env, context, projectId, entityType, entityId) {
  const config = ENTITY_TABLES[entityType];
  if (!config) return false;
  const activeFarmerFilter = entityType === 'FARMER' ? ' AND deleted_at IS NULL' : '';
  const row = await env.DB.prepare(`SELECT ${config.id} FROM ${config.table} WHERE ${config.id} = ? AND organization_id = ? AND project_id = ?${activeFarmerFilter} LIMIT 1`).bind(entityId, context.organizationId, projectId).first();
  return Boolean(row);
}

function normalizeEvidenceKey(storageKey, organizationId, projectId, evidenceId) {
  const requested = String(storageKey || '').replace(/^\/+/, '');
  if (!requested || requested.includes('..') || requested.startsWith('models/')) return null;
  const prefix = `evidence/${organizationId}/${projectId}/${evidenceId}/`;
  return requested.startsWith(prefix) ? requested : `${prefix}${requested.split('/').pop()}`;
}

async function getEvidence(env, context, projectId, evidenceId) {
  return env.DB.prepare(`SELECT * FROM evidence WHERE evidence_id = ? AND organization_id = ? AND project_id = ? LIMIT 1`).bind(evidenceId, context.organizationId, projectId).first();
}

async function uploadEvidence(request, env, context, projectId, evidenceId) {
  const evidence = await getEvidence(env, context, projectId, evidenceId);
  if (!evidence) return json({ error: 'not_found' }, 404);
  const bucket = evidenceBucket(env);
  if (!bucket || typeof bucket.put !== 'function') return json({ error: 'evidence_storage_not_configured' }, 503);
  if (evidence.status !== 'PENDING') return json({ error: 'evidence_status_locked', status: evidence.status }, 409);
  if (evidence.uploaded_at) return json({ error: 'evidence_already_uploaded' }, 409);
  const lengthHeader = request.headers.get('Content-Length');
  if (!lengthHeader) return json({ error: 'content_length_required' }, 411);
  const length = Number(lengthHeader);
  if (!Number.isSafeInteger(length) || length < 1) return json({ error: 'invalid_content_length' }, 400);
  if (length > MAX_EVIDENCE_BYTES) return json({ error: 'file_too_large', max_bytes: MAX_EVIDENCE_BYTES }, 413);
  if (!request.body) return json({ error: 'empty_body' }, 400);
  const contentType = (request.headers.get('Content-Type') || 'application/octet-stream').split(';', 1)[0].trim().toLowerCase();
  if (!SAFE_EVIDENCE_CONTENT_TYPES.has(contentType)) return json({ error: 'unsupported_content_type' }, 415);

  const bytes = await request.arrayBuffer();
  if (bytes.byteLength !== length) return json({ error: 'content_length_mismatch', declared: length, received: bytes.byteLength }, 400);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const actualHash = [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
  if (actualHash !== String(evidence.content_hash).toLowerCase()) return json({ error: 'content_hash_mismatch' }, 422);

  const objectMetadata = {
    evidenceId: evidence.evidence_id,
    organizationId: evidence.organization_id,
    projectId: evidence.project_id,
    contentHash: actualHash,
  };
  // Evidence keys are create-once. A retry may find an orphaned object left
  // by a prior D1 failure; never overwrite it, even during concurrent retries.
  let object = await bucket.put(evidence.storage_key, bytes, {
    onlyIf: { etagDoesNotMatch: '*' },
    httpMetadata: { contentType, contentLength: length },
    customMetadata: objectMetadata,
    sha256: digest,
  });
  if (!object) {
    const existingObject = await bucket.get(evidence.storage_key);
    if (!existingObject) return json({ error: 'evidence_object_conflict' }, 409);
    const metadata = existingObject.customMetadata || {};
    if (
      metadata.evidenceId !== evidence.evidence_id ||
      metadata.organizationId !== evidence.organization_id ||
      metadata.projectId !== evidence.project_id ||
      String(metadata.contentHash || '').toLowerCase() !== actualHash ||
      existingObject.size !== length
    ) {
      return json({ error: 'evidence_object_mismatch' }, 409);
    }
    const existingBytes = await existingObject.arrayBuffer();
    const existingDigest = await crypto.subtle.digest('SHA-256', existingBytes);
    const existingHash = [...new Uint8Array(existingDigest)].map(b => b.toString(16).padStart(2, '0')).join('');
    if (existingHash !== actualHash) return json({ error: 'evidence_object_content_mismatch' }, 409);
    object = existingObject;
  }
  const now = new Date().toISOString();
  const mutation = env.DB.prepare(`UPDATE evidence SET content_type = ?, content_length = ?, storage_etag = ?, uploaded_at = ?, updated_at = ? WHERE evidence_id = ? AND organization_id = ? AND project_id = ? AND status = 'PENDING' AND uploaded_at IS NULL`).bind(contentType, length, object?.etag || null, now, now, evidenceId, context.organizationId, projectId);
  const results = await env.DB.batch([mutation, auditStatement(env.DB, context, projectId, evidenceId, 'UPLOAD', { storage_key: evidence.storage_key, content_type: contentType, content_length: length, content_hash: actualHash, etag: object?.etag || null, device_id: request.headers.get('X-Device-ID') || null }, true)]);
  if (!results[0]?.meta?.changes) return json({ error: 'evidence_upload_conflict' }, 409);
  return json({ evidence_id: evidenceId, storage_key: evidence.storage_key, etag: object?.etag || null, content_hash: actualHash }, 201);
}

async function downloadEvidence(env, context, projectId, evidenceId) {
  const evidence = await getEvidence(env, context, projectId, evidenceId);
  if (!evidence) return json({ error: 'not_found' }, 404);
  const bucket = evidenceBucket(env);
  if (!bucket || typeof bucket.get !== 'function') return json({ error: 'evidence_storage_not_configured' }, 503);
  const object = await bucket.get(evidence.storage_key);
  if (!object) return json({ error: 'object_not_found' }, 404);
  const metadata = object.customMetadata || {};
  if (metadata.evidenceId !== evidence.evidence_id || metadata.organizationId !== evidence.organization_id || metadata.projectId !== evidence.project_id || String(metadata.contentHash || '').toLowerCase() !== String(evidence.content_hash).toLowerCase()) {
    return json({ error: 'object_metadata_mismatch' }, 409);
  }
  if (evidence.storage_etag && object.httpEtag && evidence.storage_etag !== object.httpEtag) return json({ error: 'object_etag_mismatch' }, 409);
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  const contentType = SAFE_EVIDENCE_CONTENT_TYPES.has(String(evidence.content_type || '').toLowerCase())
    ? String(evidence.content_type).toLowerCase()
    : 'application/octet-stream';
  const extension = EVIDENCE_EXTENSIONS[contentType] || 'bin';
  headers.set('Content-Type', contentType);
  headers.set('Content-Disposition', `attachment; filename="evidence-${encodeURIComponent(evidence.evidence_id)}.${extension}"`);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('ETag', object.httpEtag);
  headers.set('Cache-Control', 'private, no-store');
  headers.set('Access-Control-Allow-Origin', '*');
  return new Response(object.body, { status: 200, headers });
}

async function handleConflicts(request, env, context, url) {
  const match = url.pathname.match(/^\/api\/v1\/conflicts(?:\/([^/]+))?$/);
  if (!match) return json({ error: 'not_found' }, 404);
  const id = match[1];
  const projectId = url.searchParams.get('project_id') || request.headers.get('X-Project-ID');
  if (!projectId) return json({ error: 'project_id_required' }, 400);
  const readAccess = await requireProjectAccess(context, projectId, env, 'read');
  if (!readAccess.ok) return withCors(readAccess.response);
  if (request.method === 'GET') {
    if (id) {
      const row = await env.DB.prepare(`SELECT * FROM conflicts WHERE conflict_id = ? AND organization_id = ? AND project_id = ? LIMIT 1`).bind(id, context.organizationId, projectId).first();
      return row ? json(row) : json({ error: 'not_found' }, 404);
    }
    const status = url.searchParams.get('status') || 'OPEN';
    if (!CONFLICT_STATUSES.has(status)) return json({ error: 'invalid_status' }, 400);
    const { results } = await env.DB.prepare(`SELECT * FROM conflicts WHERE organization_id = ? AND project_id = ? AND resolution_status = ? ORDER BY created_at ASC, conflict_id ASC LIMIT 100`).bind(context.organizationId, projectId, status).all();
    return json({ data: results || [] });
  }
  if (request.method === 'PUT' && id) {
    const writeAccess = await requireProjectAccess(context, projectId, env, 'review');
    if (!writeAccess.ok) return withCors(writeAccess.response);
    const parsed = await parseJson(request); if (!parsed.ok) return parsed.response;
    const action = String(parsed.value.action || '').toUpperCase();
    if (action === 'APPLY_INCOMING') {
      const target = await env.DB.prepare(`SELECT * FROM conflicts WHERE conflict_id = ? AND organization_id = ? AND project_id = ? LIMIT 1`).bind(id, context.organizationId, projectId).first();
      if (!target) return json({ error: 'not_found' }, 404);
      if (target.entity_type === 'FARMER') return applyFarmerConflictSnapshot(id, parsed.value, request, env, context, projectId, target);
      if (target.entity_type === 'PLOT') return applyPlotConflictSnapshot(id, parsed.value, request, env, context, projectId, target);
      if (target.entity_type === 'SURVEY') return applySurveyConflictSnapshot(id, request, env, context, projectId, target);
      if (['FARM','FARMER_FARM','FARM_PLOT','CROP_CYCLE','PRODUCTION_RECORD'].includes(target.entity_type)) return applyFarmDomainConflictSnapshot(id, request, env, context, projectId, target);
      return json({ error: 'entity_apply_not_supported', entity_type: target.entity_type }, 400);
    }
    const status = String(parsed.value.resolution_status || '').toUpperCase();
    // Only rejection is supported as a review-only action. Applying incoming data
    // is a separate, entity-specific operation with a version precondition.
    if (status !== 'REJECTED') return json({ error: 'resolution_action_not_supported' }, 400);
    const current = await env.DB.prepare(`SELECT * FROM conflicts WHERE conflict_id = ? AND organization_id = ? AND project_id = ? LIMIT 1`).bind(id, context.organizationId, projectId).first();
    if (!current) return json({ error: 'not_found' }, 404);
    if (current.resolution_status !== 'OPEN') return json({ error: 'already_resolved', resolution_status: current.resolution_status }, 409);
    const now = new Date().toISOString();
    const mutation = env.DB.prepare(`UPDATE conflicts SET resolution_status = ?, resolved_by = ?, resolved_at = ? WHERE conflict_id = ? AND organization_id = ? AND project_id = ? AND resolution_status = 'OPEN' AND (? != 'REJECTED' OR EXISTS (SELECT 1 FROM sync_events WHERE sync_event_id = conflicts.incoming_event_id AND organization_id = conflicts.organization_id AND project_id = conflicts.project_id AND status = 'CONFLICT'))`).bind(status, context.userId, now, id, context.organizationId, projectId, status);
    const detail = { resolution_status: status, entity_type: current.entity_type, entity_id: current.entity_id, device_id: request.headers.get('X-Device-ID') || null };
    if (status === 'REJECTED') {
      // Rejecting an incoming snapshot is a terminal sync decision, not merely
      // a review label. Keep the operational entity unchanged and transition
      // its original conflict event in the same D1 batch.
      const rejectEvent = env.DB.prepare(`UPDATE sync_events SET status = 'REJECTED', error_json = ? WHERE sync_event_id = ? AND organization_id = ? AND project_id = ? AND status = 'CONFLICT' AND EXISTS (SELECT 1 FROM conflicts WHERE conflict_id = ? AND resolution_status = 'REJECTED')`).bind(JSON.stringify({ reason: 'conflict_rejected', conflict_id: id }), current.incoming_event_id, context.organizationId, projectId, id);
      const results = await env.DB.batch([mutation, rejectEvent, auditStatement(env.DB, context, projectId, id, 'CONFLICT_RESOLVED', detail, true)]);
      if (!results[0]?.meta?.changes || !results[1]?.meta?.changes) return json({ error: 'conflict_already_resolved' }, 409);
    } else {
      const results = await env.DB.batch([mutation, auditStatement(env.DB, context, projectId, id, 'CONFLICT_RESOLVED', detail, true)]);
      if (!results[0]?.meta?.changes) return json({ error: 'conflict_already_resolved' }, 409);
    }
    const entitySpec = ENTITY_TABLES[current.entity_type] || FARM_CONFLICT_SPECS[current.entity_type];
    const serverRecord = entitySpec
      ? await env.DB.prepare(`SELECT * FROM ${entitySpec.table} WHERE ${entitySpec.id} = ? AND organization_id = ? AND project_id = ? LIMIT 1`)
        .bind(current.entity_id, context.organizationId, projectId).first()
      : null;
    return json({
      conflict_id: id, resolution_status: status, resolved_by: context.userId, resolved_at: now,
      current_payload_json: serverRecord ? JSON.stringify(serverRecord) : null,
      version: serverRecord?.version ?? null,
    });
  }
  return json({ error: 'method_not_allowed' }, 405);
}



const FARM_CONFLICT_SPECS = {
  FARM: { table: 'farms', id: 'farm_id', resource: 'farms', fields: ['farm_name','local_reference','locality','administrative_area','country_code','approximate_area_ha','area_source','latitude','longitude','notes'] },
  FARMER_FARM: { table: 'farmer_farms', id: 'relationship_id', resource: 'farmer-farms', fields: ['farmer_id','farm_id','relationship_type','valid_from','valid_to','source','notes'] },
  FARM_PLOT: { table: 'farm_plots', id: 'farm_plot_id', resource: 'farm-plots', fields: ['farm_id','plot_id','valid_from','valid_to','source','notes'] },
  CROP_CYCLE: { table: 'crop_cycles', id: 'cycle_id', resource: 'crop-cycles', fields: ['farm_id','plot_id','crop_name','variety','season_label','planting_date','expected_harvest_date','actual_harvest_date','status','source','notes'] },
  PRODUCTION_RECORD: { table: 'production_records', id: 'production_id', resource: 'production-records', fields: ['cycle_id','farm_id','plot_id','record_type','product_name','quantity','unit','period_start','period_end','quality_grade','source','evidence_reference','notes','recorded_at'] },
};

async function applyFarmDomainConflictSnapshot(conflictId, request, env, context, projectId, conflict) {
  const spec = FARM_CONFLICT_SPECS[conflict.entity_type];
  if (!spec) return json({ error: 'entity_apply_not_supported', entity_type: conflict.entity_type }, 400);
  if (conflict.resolution_status !== 'OPEN') return json({ error: 'already_resolved', resolution_status: conflict.resolution_status }, 409);
  if (!Number.isInteger(Number(conflict.current_version)) || !Number.isInteger(Number(conflict.incoming_version))) return json({ error: 'conflict_version_invalid' }, 409);

  let incoming;
  try { incoming = JSON.parse(conflict.incoming_payload_json); } catch { return json({ error: 'incoming_snapshot_invalid' }, 422); }
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming) ||
      incoming[spec.id] !== conflict.entity_id || Number(incoming.version) !== Number(conflict.incoming_version)) {
    return json({ error: 'incoming_snapshot_invalid' }, 422);
  }

  const current = await env.DB.prepare(`SELECT * FROM ${spec.table} WHERE ${spec.id} = ? AND organization_id = ? AND project_id = ? LIMIT 1`)
    .bind(conflict.entity_id, context.organizationId, projectId).first();
  if (!current) return json({ error: 'entity_not_found', entity_type: conflict.entity_type }, 404);
  const currentVersion = Number(current.version || 1);
  const expectedVersion = Number(conflict.current_version);
  if (currentVersion !== expectedVersion) return json({ error: 'version_conflict', current_version: currentVersion }, 409);

  const changes = spec.fields.filter(field => Object.prototype.hasOwnProperty.call(incoming, field));
  if (!changes.length) return json({ error: 'incoming_snapshot_has_no_applicable_fields' }, 422);
  const merged = { ...current, ...Object.fromEntries(changes.map(field => [field, incoming[field]])) };
  const validation = await validateFarmSyncResource(env, context, projectId, conflict.entity_type, merged, current);
  if (validation) return json({ error: validation.error, field: validation.field }, validation.status || 422);

  const now = new Date().toISOString();
  const nextVersion = currentVersion + 1;
  const assignments = [...changes.map(field => `${field} = ?`), 'updated_by = ?', 'updated_at = ?', 'version = ?'];
  const values = [...changes.map(field => incoming[field]), context.userId, now, nextVersion,
    conflict.entity_id, context.organizationId, projectId, expectedVersion, conflictId,
    context.organizationId, projectId, conflict.entity_type, conflict.entity_id];
  const updateEntity = env.DB.prepare(`UPDATE ${spec.table} SET ${assignments.join(', ')}
    WHERE ${spec.id} = ? AND organization_id = ? AND project_id = ? AND version = ?
    AND EXISTS (
      SELECT 1 FROM conflicts c JOIN sync_events e ON e.sync_event_id = c.incoming_event_id
      WHERE c.conflict_id = ? AND c.organization_id = ? AND c.project_id = ?
        AND c.entity_type = ? AND c.entity_id = ? AND c.resolution_status = 'OPEN'
        AND e.status = 'CONFLICT' AND e.entity_type = c.entity_type
        AND e.entity_id = c.entity_id AND e.organization_id = c.organization_id AND e.project_id = c.project_id
    )`).bind(...values);
  const applyEvent = env.DB.prepare(`UPDATE sync_events SET status = 'APPLIED', applied_at = ?, error_json = NULL
    WHERE sync_event_id = ? AND organization_id = ? AND project_id = ? AND status = 'CONFLICT'
      AND entity_type = ? AND entity_id = ? AND changes() = 1`)
    .bind(now, conflict.incoming_event_id, context.organizationId, projectId, conflict.entity_type, conflict.entity_id);
  const resolveConflict = env.DB.prepare(`UPDATE conflicts SET resolution_status = 'APPLIED', resolved_by = ?, resolved_at = ?
    WHERE conflict_id = ? AND organization_id = ? AND project_id = ? AND entity_type = ? AND entity_id = ?
      AND resolution_status = 'OPEN' AND EXISTS (
        SELECT 1 FROM sync_events WHERE sync_event_id = ? AND status = 'APPLIED'
          AND entity_type = ? AND entity_id = ? AND organization_id = ? AND project_id = ?
      )`).bind(context.userId, now, conflictId, context.organizationId, projectId,
        conflict.entity_type, conflict.entity_id, conflict.incoming_event_id, conflict.entity_type,
        conflict.entity_id, context.organizationId, projectId);
  const audit = env.DB.prepare(`INSERT INTO audit_log
    (entity_type, entity_id, action, actor_id, organization_id, project_id, device_id, detail_json)
    SELECT ?, ?, 'CONFLICT_INCOMING_APPLIED', ?, ?, ?, ?, ?
    WHERE EXISTS (SELECT 1 FROM conflicts WHERE conflict_id = ? AND resolution_status = 'APPLIED'
      AND entity_type = ? AND entity_id = ?)
      AND EXISTS (SELECT 1 FROM sync_events WHERE sync_event_id = ? AND status = 'APPLIED'
      AND entity_type = ? AND entity_id = ? AND organization_id = ? AND project_id = ?)`)
    .bind(conflict.entity_type, conflict.entity_id, context.userId, context.organizationId, projectId,
      request.headers.get('X-Device-ID') || null,
      JSON.stringify({ conflict_id: conflictId, sync_event_id: conflict.incoming_event_id,
        previous_version: currentVersion, version: nextVersion }), conflictId,
      conflict.entity_type, conflict.entity_id, conflict.incoming_event_id, conflict.entity_type,
      conflict.entity_id, context.organizationId, projectId);

  let results;
  try {
    results = await env.DB.batch([updateEntity, applyEvent, resolveConflict, audit]);
  } catch (error) {
    if (/unique|constraint/i.test(String(error?.message || error))) return json({ error: 'entity_field_conflict' }, 409);
    return json({ error: 'conflict_apply_failed' }, 500);
  }
  const changed = result => Number(result?.meta?.changes ?? result?.changes ?? 0) > 0;
  if (!changed(results[0]) || !changed(results[1]) || !changed(results[2])) return json({ error: 'conflict_apply_race' }, 409);
  return json({ conflict_id: conflictId, resolution_status: 'APPLIED', entity_type: conflict.entity_type,
    entity_id: conflict.entity_id, version: nextVersion });
}


async function applySurveyConflictSnapshot(conflictId, request, env, context, projectId, conflict) {
  if (conflict.resolution_status !== 'OPEN') return json({ error: 'already_resolved', resolution_status: conflict.resolution_status }, 409);
  if (!Number.isInteger(Number(conflict.current_version)) || !Number.isInteger(Number(conflict.incoming_version))) {
    return json({ error: 'conflict_version_invalid' }, 409);
  }

  let incoming;
  try { incoming = JSON.parse(conflict.incoming_payload_json); } catch { return json({ error: 'incoming_snapshot_invalid' }, 422); }
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming) ||
      incoming.survey_id !== conflict.entity_id ||
      Number(incoming.version) !== Number(conflict.incoming_version)) {
    return json({ error: 'incoming_snapshot_invalid' }, 422);
  }

  // V1 included client created_at, which the server replaces on ingest. Its
  // proof cannot be reconstructed from the stored conflict snapshot. Only v2
  // can be safely applied from this immutable server-stored representation.
  if (typeof incoming.merkle_proof_hash !== 'string' || !incoming.merkle_proof_hash.startsWith('v2:')) {
    return json({ error: 'legacy_survey_proof_not_applicable' }, 422);
  }
  const expectedProof = `v2:${await sha256Hex(surveyProofV2Payload(incoming))}`;
  if (expectedProof !== incoming.merkle_proof_hash) return json({ error: 'tampered_data', proof_version: 2 }, 422);

  const current = await env.DB.prepare(`SELECT * FROM surveys WHERE survey_id = ? AND organization_id = ? AND project_id = ? LIMIT 1`)
    .bind(conflict.entity_id, context.organizationId, projectId).first();
  if (!current) return json({ error: 'survey_not_found' }, 404);
  const currentVersion = Number(current.version || 1);
  const expectedVersion = Number(conflict.current_version);
  if (currentVersion !== expectedVersion) return json({ error: 'version_conflict', current_version: currentVersion }, 409);

  // Verify both manifests against tenant-scoped evidence rows and immutable
  // R2 bytes before changing the survey's manifest pointer. Evidence rows and
  // objects are never rewritten or deleted during survey reconciliation.
  const currentEvidence = await verifySurveyEvidenceManifest(
    env, context, projectId, conflict.entity_id, current.photo_manifest_json,
  );
  if (!currentEvidence.ok) return json({ error: currentEvidence.reason }, currentEvidence.status || 409);
  const incomingEvidence = await verifySurveyEvidenceManifest(
    env, context, projectId, conflict.entity_id, incoming.photo_manifest_json,
  );
  if (!incomingEvidence.ok) return json({ error: incomingEvidence.reason }, incomingEvidence.status || 409);

  if (typeof incoming.farmer_id !== 'string' || !incoming.farmer_id.trim() ||
      typeof incoming.agent_id !== 'string' || !incoming.agent_id.trim() ||
      typeof incoming.schema_id !== 'string' || !incoming.schema_id.trim() ||
      !Number.isInteger(Number(incoming.schema_version)) || Number(incoming.schema_version) < 1 ||
      typeof incoming.form_data_json !== 'string') {
    return json({ error: 'incoming_snapshot_invalid', field: 'survey_required_fields' }, 422);
  }
  if (typeof incoming.estimated_yield_kg !== 'number' || !Number.isFinite(incoming.estimated_yield_kg) || incoming.estimated_yield_kg < 0 ||
      (incoming.actual_harvest_kg !== null && incoming.actual_harvest_kg !== undefined &&
        (typeof incoming.actual_harvest_kg !== 'number' || !Number.isFinite(incoming.actual_harvest_kg) || incoming.actual_harvest_kg < 0)) ||
      !Number.isInteger(incoming.survey_duration_seconds) || incoming.survey_duration_seconds < 0 ||
      (incoming.pest_infestation_level !== null && incoming.pest_infestation_level !== undefined && typeof incoming.pest_infestation_level !== 'string') ||
      !['HIGH', 'LOW_ESTIMATE'].includes(incoming.confidence_rating)) {
    return json({ error: 'incoming_snapshot_invalid', field: 'survey_measurement_fields' }, 422);
  }
  const hasLatitude = incoming.gps_latitude !== null && incoming.gps_latitude !== undefined;
  const hasLongitude = incoming.gps_longitude !== null && incoming.gps_longitude !== undefined;
  if (hasLatitude !== hasLongitude ||
      (hasLatitude && (typeof incoming.gps_latitude !== 'number' || !Number.isFinite(incoming.gps_latitude) || incoming.gps_latitude < -90 || incoming.gps_latitude > 90 ||
        typeof incoming.gps_longitude !== 'number' || !Number.isFinite(incoming.gps_longitude) || incoming.gps_longitude < -180 || incoming.gps_longitude > 180)) ||
      (incoming.gps_accuracy_meters !== null && incoming.gps_accuracy_meters !== undefined &&
        (typeof incoming.gps_accuracy_meters !== 'number' || !Number.isFinite(incoming.gps_accuracy_meters) || incoming.gps_accuracy_meters < 0))) {
    return json({ error: 'incoming_snapshot_invalid', field: 'survey_gps_fields' }, 422);
  }
  if (incoming.plot_id !== null && incoming.plot_id !== undefined && typeof incoming.plot_id !== 'string') {
    return json({ error: 'incoming_snapshot_invalid', field: 'plot_id' }, 422);
  }

  const schemaRow = await env.DB.prepare(`SELECT schema_json FROM survey_schemas WHERE schema_id = ? AND version = ? AND organization_id = ? AND (project_id IS NULL OR project_id = ?) LIMIT 1`)
    .bind(incoming.schema_id, Number(incoming.schema_version), context.organizationId, projectId).first();
  if (!schemaRow) return json({ error: 'survey_schema_not_found' }, 422);
  const answerValidation = validateSurveyAnswers(schemaRow.schema_json, incoming.form_data_json);
  if (!answerValidation.ok) return json({ error: answerValidation.reason, field: answerValidation.field }, 422);
  const projectionValidation = validateSurveyAnswerProjection(incoming);
  if (!projectionValidation.ok) return json({ error: projectionValidation.reason, field: projectionValidation.field }, 422);

  const farmer = await env.DB.prepare(`SELECT farmer_id FROM farmers WHERE farmer_id = ? AND organization_id = ? AND project_id = ? AND deleted_at IS NULL LIMIT 1`)
    .bind(incoming.farmer_id, context.organizationId, projectId).first();
  if (!farmer) return json({ error: 'farmer_not_found' }, 404);
  if (incoming.plot_id) {
    const plot = await env.DB.prepare(`SELECT plot_id, farmer_id FROM plots WHERE plot_id = ? AND organization_id = ? AND project_id = ? LIMIT 1`)
      .bind(incoming.plot_id, context.organizationId, projectId).first();
    if (!plot || (plot.farmer_id && plot.farmer_id !== incoming.farmer_id)) return json({ error: 'plot_farmer_relationship_invalid' }, 404);
  }

  const event = await env.DB.prepare(`SELECT actor_id, entity_type, entity_id, status FROM sync_events WHERE sync_event_id = ? AND organization_id = ? AND project_id = ? LIMIT 1`)
    .bind(conflict.incoming_event_id, context.organizationId, projectId).first();
  if (!event || event.status !== 'CONFLICT' || event.entity_type !== 'SURVEY' ||
      event.entity_id !== conflict.entity_id || event.actor_id !== incoming.agent_id) {
    return json({ error: 'survey_conflict_event_invalid' }, 409);
  }
  const agent = await env.DB.prepare(`SELECT user_id FROM project_members WHERE project_id = ? AND user_id = ? AND status = 'ACTIVE' AND role IN ('MANAGER', 'FIELD_AGENT') LIMIT 1`)
    .bind(projectId, incoming.agent_id).first();
  if (!agent) return json({ error: 'survey_agent_not_active' }, 409);

  const evidenceGuards = incomingEvidence.items;
  const now = new Date().toISOString();
  const nextVersion = currentVersion + 1;
  const fields = [
    'plot_id', 'farmer_id', 'agent_id', 'schema_id', 'schema_version',
    'estimated_yield_kg', 'actual_harvest_kg', 'pest_infestation_level',
    'survey_duration_seconds', 'form_data_json', 'confidence_rating',
    'merkle_proof_hash', 'gps_latitude', 'gps_longitude', 'gps_accuracy_meters', 'photo_manifest_json',
  ];
  const statements = buildSurveyConflictBatch(env.DB, {
    fields, incoming, context, projectId, now, nextVersion, conflict, conflictId,
    expectedVersion, evidenceGuards, request,
  });

  let results;
  try {
    results = await env.DB.batch(statements);
  } catch (error) {
    if (/unique|constraint/i.test(String(error?.message || error))) return json({ error: 'survey_field_conflict' }, 409);
    return json({ error: 'conflict_apply_failed' }, 500);
  }
  const changed = result => Number(result?.meta?.changes ?? result?.changes ?? 0) > 0;
  if (!changed(results[0]) || !changed(results[1]) || !changed(results[2])) return json({ error: 'conflict_apply_race' }, 409);
  return json({ conflict_id: conflictId, resolution_status: 'APPLIED', entity_type: 'SURVEY', entity_id: conflict.entity_id, version: nextVersion });
}

async function verifySurveyEvidenceManifest(env, context, projectId, surveyId, rawManifest) {
  const parsed = parseSurveyEvidenceManifest(rawManifest);
  if (!parsed.ok) return { ok: false, reason: parsed.reason, status: 422, items: [] };
  if (parsed.items.length === 0) return { ok: true, items: [] };

  const bucket = evidenceBucket(env);
  if (!bucket || typeof bucket.get !== 'function') {
    return { ok: false, reason: 'survey_evidence_storage_unavailable', status: 503 };
  }

  let totalBytes = 0;
  for (const item of parsed.items) {
    const evidence = await env.DB.prepare(`SELECT evidence_id, organization_id, project_id, entity_type, entity_id, evidence_type, storage_key, content_hash, status, uploaded_at, content_length, content_type FROM evidence WHERE evidence_id = ? AND organization_id = ? AND project_id = ? AND entity_type = 'SURVEY' AND entity_id = ? LIMIT 1`)
      .bind(item.evidence_id, context.organizationId, projectId, surveyId).first();
    if (!evidence) return { ok: false, reason: 'survey_evidence_reference_not_found' };
    if (evidence.evidence_type !== 'PHOTO' || !['PENDING', 'VERIFIED'].includes(evidence.status) ||
        typeof evidence.content_type !== 'string' || !evidence.content_type.toLowerCase().startsWith('image/') ||
        !evidence.uploaded_at || !Number.isInteger(Number(evidence.content_length)) ||
        Number(evidence.content_length) <= 0 || Number(evidence.content_length) > MAX_EVIDENCE_BYTES ||
        (totalBytes += Number(evidence.content_length)) > MAX_SURVEY_EVIDENCE_TOTAL_BYTES ||
        String(evidence.content_hash || '').toLowerCase() !== item.content_hash ||
        evidence.storage_key !== `evidence/${context.organizationId}/${projectId}/${item.evidence_id}/${String(evidence.storage_key || '').split('/').pop()}`) {
      return { ok: false, reason: 'survey_evidence_provenance_invalid' };
    }

    let object;
    try { object = await bucket.get(evidence.storage_key); } catch {
      return { ok: false, reason: 'survey_evidence_storage_unavailable', status: 503 };
    }
    if (!object) return { ok: false, reason: 'survey_evidence_object_missing' };
    const metadata = object.customMetadata || {};
    if (metadata.evidenceId !== evidence.evidence_id ||
        metadata.organizationId !== context.organizationId ||
        metadata.projectId !== projectId ||
        String(metadata.contentHash || '').toLowerCase() !== item.content_hash ||
        Number(object.size) !== Number(evidence.content_length)) {
      return { ok: false, reason: 'survey_evidence_object_provenance_invalid' };
    }

    let bytes;
    try { bytes = await object.arrayBuffer(); } catch {
      return { ok: false, reason: 'survey_evidence_object_unreadable' };
    }
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const actualHash = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
    if (bytes.byteLength !== Number(evidence.content_length) || actualHash !== item.content_hash) {
      return { ok: false, reason: 'survey_evidence_object_content_mismatch' };
    }
  }
  return { ok: true, items: parsed.items };
}

async function applyFarmerConflictSnapshot(conflictId, body, request, env, context, projectId) {
  const conflict = await env.DB.prepare(`SELECT * FROM conflicts WHERE conflict_id = ? AND organization_id = ? AND project_id = ? LIMIT 1`).bind(conflictId, context.organizationId, projectId).first();
  if (!conflict) return json({ error: 'not_found' }, 404);
  if (conflict.resolution_status !== 'OPEN') return json({ error: 'already_resolved', resolution_status: conflict.resolution_status }, 409);
  if (conflict.entity_type !== 'FARMER') return json({ error: 'entity_apply_not_supported', entity_type: conflict.entity_type }, 400);
  if (!Number.isInteger(Number(conflict.current_version)) || !Number.isInteger(Number(conflict.incoming_version))) return json({ error: 'conflict_version_invalid' }, 409);

  let incoming;
  try { incoming = JSON.parse(conflict.incoming_payload_json); } catch { return json({ error: 'incoming_snapshot_invalid' }, 422); }
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming) || incoming.farmer_id !== conflict.entity_id ||
      Number(incoming.version) !== Number(conflict.incoming_version)) return json({ error: 'incoming_snapshot_invalid' }, 422);
  const current = await env.DB.prepare(`SELECT * FROM farmers WHERE farmer_id = ? AND organization_id = ? AND project_id = ? LIMIT 1`).bind(conflict.entity_id, context.organizationId, projectId).first();
  if (!current || current.deleted_at) return json({ error: 'farmer_not_found' }, 404);
  const expectedVersion = Number(conflict.current_version);
  const currentVersion = Number(current.version || 1);
  if (currentVersion !== expectedVersion) return json({ error: 'version_conflict', current_version: currentVersion }, 409);

  // Deliberately narrow allowlist: identity hashes, credit score, tenancy,
  // lifecycle, sync metadata, attribution, timestamps and version stay server-owned.
  const allowed = ['national_id','first_name','last_name','phone_number','gender','date_of_birth','village_name','cooperative_id'];
  const changes = allowed.filter(field => Object.prototype.hasOwnProperty.call(incoming, field));
  const merged = { ...current, ...Object.fromEntries(changes.map(field => [field, incoming[field]])) };
  if (!String(merged.first_name || '').trim() || !String(merged.last_name || '').trim() || !String(merged.village_name || '').trim()) {
    return json({ error: 'incoming_snapshot_invalid', field: 'required_farmer_fields' }, 422);
  }
  if (changes.some(field => incoming[field] !== null && typeof incoming[field] !== 'string')) return json({ error: 'incoming_snapshot_invalid', field: 'farmer_field_type' }, 422);
  if (!changes.length) return json({ error: 'incoming_snapshot_has_no_applicable_fields' }, 422);

  const now = new Date().toISOString();
  const nextVersion = currentVersion + 1;
  const assignments = [...changes.map(field => `${field} = ?`), 'updated_by = ?', 'updated_at = ?', 'sync_status = ?', 'version = ?'];
  const values = [...changes.map(field => incoming[field]), context.userId, now, 'SYNCED', nextVersion,
    conflict.entity_id, context.organizationId, projectId, expectedVersion, conflictId, context.organizationId, projectId];
  const updateFarmer = env.DB.prepare(`UPDATE farmers SET ${assignments.join(', ')} WHERE farmer_id = ? AND organization_id = ? AND project_id = ? AND version = ? AND deleted_at IS NULL AND EXISTS (SELECT 1 FROM conflicts c JOIN sync_events e ON e.sync_event_id = c.incoming_event_id WHERE c.conflict_id = ? AND c.organization_id = ? AND c.project_id = ? AND c.resolution_status = 'OPEN' AND e.status = 'CONFLICT' AND e.entity_type = 'FARMER' AND e.entity_id = c.entity_id AND e.organization_id = c.organization_id AND e.project_id = c.project_id)`).bind(...values);
  const applyEvent = env.DB.prepare(`UPDATE sync_events SET status = 'APPLIED', applied_at = ?, error_json = NULL WHERE sync_event_id = ? AND organization_id = ? AND project_id = ? AND status = 'CONFLICT' AND entity_type = 'FARMER' AND entity_id = ? AND changes() = 1`).bind(now, conflict.incoming_event_id, context.organizationId, projectId, conflict.entity_id);
  const resolveConflict = env.DB.prepare(`UPDATE conflicts SET resolution_status = 'APPLIED', resolved_by = ?, resolved_at = ? WHERE conflict_id = ? AND organization_id = ? AND project_id = ? AND resolution_status = 'OPEN' AND EXISTS (SELECT 1 FROM sync_events WHERE sync_event_id = ? AND status = 'APPLIED' AND entity_type = 'FARMER' AND entity_id = ? AND organization_id = ? AND project_id = ? )`).bind(context.userId, now, conflictId, context.organizationId, projectId, conflict.incoming_event_id, conflict.entity_id, context.organizationId, projectId);
  const audit = env.DB.prepare(`INSERT INTO audit_log (entity_type, entity_id, action, actor_id, organization_id, project_id, device_id, detail_json) SELECT 'FARMER', ?, 'CONFLICT_INCOMING_APPLIED', ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM conflicts WHERE conflict_id = ? AND resolution_status = 'APPLIED') AND EXISTS (SELECT 1 FROM sync_events WHERE sync_event_id = ? AND status = 'APPLIED' AND entity_type = 'FARMER' AND entity_id = ? AND organization_id = ? AND project_id = ?)`).bind(conflict.entity_id, context.userId, context.organizationId, projectId, request.headers.get('X-Device-ID') || null, JSON.stringify({ conflict_id: conflictId, sync_event_id: conflict.incoming_event_id, previous_version: currentVersion, version: nextVersion }), conflictId, conflict.incoming_event_id, conflict.entity_id, context.organizationId, projectId);
  let results;
  try {
    results = await env.DB.batch([updateFarmer, applyEvent, resolveConflict, audit]);
  } catch (error) {
    if (/unique|constraint/i.test(String(error?.message || error))) return json({ error: 'farmer_field_conflict' }, 409);
    return json({ error: 'conflict_apply_failed' }, 500);
  }
  if (!results[0]?.meta?.changes || !results[1]?.meta?.changes || !results[2]?.meta?.changes) {
    return json({ error: 'conflict_apply_race' }, 409);
  }
  return json({ conflict_id: conflictId, resolution_status: 'APPLIED', entity_type: 'FARMER', entity_id: conflict.entity_id, version: nextVersion });
}

async function applyPlotConflictSnapshot(conflictId, body, request, env, context, projectId, conflict) {
  if (conflict.resolution_status !== 'OPEN') return json({ error: 'already_resolved', resolution_status: conflict.resolution_status }, 409);
  if (!Number.isInteger(Number(conflict.current_version)) || !Number.isInteger(Number(conflict.incoming_version))) return json({ error: 'conflict_version_invalid' }, 409);
  let incoming;
  try { incoming = JSON.parse(conflict.incoming_payload_json); } catch { return json({ error: 'incoming_snapshot_invalid' }, 422); }
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming) || incoming.plot_id !== conflict.entity_id ||
      Number(incoming.version) !== Number(conflict.incoming_version)) return json({ error: 'incoming_snapshot_invalid' }, 422);

  const current = await env.DB.prepare(`SELECT * FROM plots WHERE plot_id = ? AND organization_id = ? AND project_id = ? LIMIT 1`).bind(conflict.entity_id, context.organizationId, projectId).first();
  if (!current) return json({ error: 'plot_not_found' }, 404);
  const currentVersion = Number(current.version || 1);
  const expectedVersion = Number(conflict.current_version);
  if (currentVersion !== expectedVersion) return json({ error: 'version_conflict', current_version: currentVersion }, 409);

  const allowed = ['farmer_id','plot_code','plot_name','elevation_meters','slope_percentage','geometry_type','geojson_data','primary_crop','planting_year'];
  const changes = allowed.filter(field => Object.prototype.hasOwnProperty.call(incoming, field));
  if (!changes.includes('geometry_type') || !changes.includes('geojson_data')) {
    return json({ error: 'incoming_snapshot_invalid', field: 'plot_geometry_required' }, 422);
  }
  const mergedFarmerId = Object.prototype.hasOwnProperty.call(incoming, 'farmer_id') ? incoming.farmer_id : current.farmer_id;
  if (mergedFarmerId !== null && mergedFarmerId !== undefined) {
    if (typeof mergedFarmerId !== 'string' || !mergedFarmerId.trim()) return json({ error: 'incoming_snapshot_invalid', field: 'farmer_id' }, 422);
    const farmer = await env.DB.prepare(`SELECT farmer_id FROM farmers WHERE farmer_id = ? AND organization_id = ? AND project_id = ? AND deleted_at IS NULL LIMIT 1`).bind(mergedFarmerId, context.organizationId, projectId).first();
    if (!farmer) return json({ error: 'farmer_not_found' }, 404);
  }

  const geometry = normalizePlotGeometry(incoming.geometry_type, incoming.geojson_data,
    Object.prototype.hasOwnProperty.call(incoming, 'area_hectares') ? incoming.area_hectares : current.area_hectares);
  if (!geometry.ok) return json({ error: geometry.reason, field: 'geojson_data' }, 422);

  const merged = { ...current };
  for (const field of changes) merged[field] = incoming[field];
  merged.area_hectares = geometry.areaHectares;
  merged.geojson_data = geometry.geojsonData;
  merged.eudr_deforestation_risk = derivePlotRisk(merged.geometry_type, geometry.areaHectares, current.eudr_deforestation_risk || 'UNKNOWN');

  const stringFields = ['plot_code','plot_name','primary_crop'];
  if (stringFields.some(field => merged[field] !== null && merged[field] !== undefined && typeof merged[field] !== 'string')) {
    return json({ error: 'incoming_snapshot_invalid', field: 'plot_field_type' }, 422);
  }
  if (merged.farmer_id !== null && merged.farmer_id !== undefined && typeof merged.farmer_id !== 'string') {
    return json({ error: 'incoming_snapshot_invalid', field: 'farmer_id' }, 422);
  }
  for (const field of ['elevation_meters','slope_percentage']) {
    if (merged[field] !== null && merged[field] !== undefined &&
        (typeof merged[field] !== 'number' || !Number.isFinite(merged[field]))) {
      return json({ error: 'incoming_snapshot_invalid', field }, 422);
    }
  }
  if (merged.slope_percentage !== null && merged.slope_percentage !== undefined &&
      (merged.slope_percentage < 0 || merged.slope_percentage > 100)) {
    return json({ error: 'incoming_snapshot_invalid', field: 'slope_percentage' }, 422);
  }
  if (merged.planting_year !== null && merged.planting_year !== undefined &&
      (typeof merged.planting_year !== 'number' || !Number.isInteger(merged.planting_year))) {
    return json({ error: 'incoming_snapshot_invalid', field: 'planting_year' }, 422);
  }
  if (!changes.length) return json({ error: 'incoming_snapshot_has_no_applicable_fields' }, 422);

  const now = new Date().toISOString();
  const nextVersion = currentVersion + 1;
  const writable = [...changes.filter(field => field !== 'geojson_data'), 'geojson_data', 'area_hectares', 'eudr_deforestation_risk'];
  const uniqueFields = [...new Set(writable)];
  const assignments = [...uniqueFields.map(field => `${field} = ?`), 'updated_by = ?', 'updated_at = ?', 'sync_status = ?', 'version = ?'];
  const values = [...uniqueFields.map(field => merged[field]), context.userId, now, 'SYNCED', nextVersion,
    conflict.entity_id, context.organizationId, projectId, expectedVersion, conflictId, context.organizationId, projectId];
  const updatePlot = env.DB.prepare(`UPDATE plots SET ${assignments.join(', ')} WHERE plot_id = ? AND organization_id = ? AND project_id = ? AND version = ? AND EXISTS (SELECT 1 FROM conflicts c JOIN sync_events e ON e.sync_event_id = c.incoming_event_id WHERE c.conflict_id = ? AND c.organization_id = ? AND c.project_id = ? AND c.entity_type = 'PLOT' AND c.entity_id = plots.plot_id AND c.resolution_status = 'OPEN' AND e.status = 'CONFLICT' AND e.entity_type = 'PLOT' AND e.entity_id = c.entity_id AND e.organization_id = c.organization_id AND e.project_id = c.project_id)`).bind(...values);
  const applyEvent = env.DB.prepare(`UPDATE sync_events SET status = 'APPLIED', applied_at = ?, error_json = NULL WHERE sync_event_id = ? AND organization_id = ? AND project_id = ? AND status = 'CONFLICT' AND entity_type = 'PLOT' AND entity_id = ? AND changes() = 1`).bind(now, conflict.incoming_event_id, context.organizationId, projectId, conflict.entity_id);
  const resolveConflict = env.DB.prepare(`UPDATE conflicts SET resolution_status = 'APPLIED', resolved_by = ?, resolved_at = ? WHERE conflict_id = ? AND organization_id = ? AND project_id = ? AND resolution_status = 'OPEN' AND entity_type = 'PLOT' AND entity_id = ? AND EXISTS (SELECT 1 FROM sync_events WHERE sync_event_id = ? AND status = 'APPLIED' AND entity_type = 'PLOT' AND entity_id = ? AND organization_id = ? AND project_id = ?)`).bind(context.userId, now, conflictId, context.organizationId, projectId, conflict.entity_id, conflict.incoming_event_id, conflict.entity_id, context.organizationId, projectId);
  const audit = env.DB.prepare(`INSERT INTO audit_log (entity_type, entity_id, action, actor_id, organization_id, project_id, device_id, detail_json) SELECT 'PLOT', ?, 'CONFLICT_INCOMING_APPLIED', ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM conflicts WHERE conflict_id = ? AND resolution_status = 'APPLIED' AND entity_type = 'PLOT' AND entity_id = ?) AND EXISTS (SELECT 1 FROM sync_events WHERE sync_event_id = ? AND status = 'APPLIED' AND entity_type = 'PLOT' AND entity_id = ? AND organization_id = ? AND project_id = ?)`).bind(conflict.entity_id, context.userId, context.organizationId, projectId, request.headers.get('X-Device-ID') || null, JSON.stringify({ conflict_id: conflictId, sync_event_id: conflict.incoming_event_id, previous_version: currentVersion, version: nextVersion, area_hectares: geometry.areaHectares }), conflictId, conflict.entity_id, conflict.incoming_event_id, conflict.entity_id, context.organizationId, projectId);

  let results;
  try {
    results = await env.DB.batch([updatePlot, applyEvent, resolveConflict, audit]);
  } catch (error) {
    if (/unique|constraint/i.test(String(error?.message || error))) return json({ error: 'plot_field_conflict' }, 409);
    return json({ error: 'conflict_apply_failed' }, 500);
  }
  if (!results[0]?.meta?.changes || !results[1]?.meta?.changes || !results[2]?.meta?.changes) {
    return json({ error: 'conflict_apply_race' }, 409);
  }
  return json({ conflict_id: conflictId, resolution_status: 'APPLIED', entity_type: 'PLOT', entity_id: conflict.entity_id, version: nextVersion, area_hectares: geometry.areaHectares });
}

async function handleAudit(request, env, context, url) {
  if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);
  const projectId = url.searchParams.get('project_id') || request.headers.get('X-Project-ID');
  if (!projectId) return json({ error: 'project_id_required' }, 400);
  // Audit records expose actor activity and operational metadata; keep them
  // available to project managers and organization OWNER/ADMIN roles only.
  const access = await requireProjectAccess(context, projectId, env, 'audit');
  if (!access.ok) return withCors(access.response);
  const entityType = url.searchParams.get('entity_type');
  const entityId = url.searchParams.get('entity_id');
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit') || 50), 1), 100);
  const clauses = ['organization_id = ?', 'project_id = ?'];
  const binds = [context.organizationId, projectId];
  if (entityType) { clauses.push('entity_type = ?'); binds.push(entityType); }
  if (entityId) { clauses.push('entity_id = ?'); binds.push(entityId); }
  const { results } = await env.DB.prepare(`SELECT * FROM audit_log WHERE ${clauses.join(' AND ')} ORDER BY created_at DESC, log_id DESC LIMIT ?`).bind(...binds, limit).all();
  return json({ data: results || [], limit });
}

function auditStatement(db, context, projectId, entityId, action, detail = {}, onlyIfPreviousChanged = false) {
  const sql = onlyIfPreviousChanged
    ? `INSERT INTO audit_log (entity_type, entity_id, action, actor_id, organization_id, project_id, device_id, detail_json) SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE changes() = 1`
    : `INSERT INTO audit_log (entity_type, entity_id, action, actor_id, organization_id, project_id, device_id, detail_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
  return db.prepare(sql).bind('EVIDENCE', entityId, action, context.userId, context.organizationId, projectId, detail?.device_id || null, JSON.stringify(detail || {}));
}

async function parseJson(request) {
  try {
    const value = await request.json();
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, response: json({ error: 'invalid_payload' }, 400) };
    return { ok: true, value };
  } catch {
    return { ok: false, response: json({ error: 'invalid_json' }, 400) };
  }
}

function withCors(response) {
  const headers = new Headers(response.headers);
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Project-ID, X-Device-ID');
  return new Response(response.body, { status: response.status, headers });
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } });
}
