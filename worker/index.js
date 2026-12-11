// worker/index.js — Cloudflare Worker backend
// Bindings: DB, MODELS, JWT_SECRET. Optional: JWT_ISSUER, JWT_AUDIENCE.

import { derivePlotRisk, idFieldForEntity, normalizePlotGeometry, sha256Hex, surveyMerklePayload, surveyProofV2Payload, tableForEntity, validateSurveyAnswers, validateSurveyAnswerProjection } from '@agri-field/shared';
import { authenticateRequest, requireProjectAccess } from './auth.js';
import { handleOperationalApi } from './operational-api.js';
import { handleFarmOperationsApi, validateFarmSyncResource } from './farm-operations-api.js';
import { handleEvidenceConflictApi } from './evidence-api.js';
import { handleWorkOperationsApi } from './work-operations-api.js';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Entity-Type, X-Project-ID, Idempotency-Key, X-Device-ID, If-Match-Version, X-Content-SHA256',
};

const SUPPORTED_ENTITIES = ['FARMER', 'PLOT', 'SURVEY', 'SCHEMA', 'FARM', 'FARMER_FARM', 'FARM_PLOT', 'CROP_CYCLE', 'PRODUCTION_RECORD'];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
    const auth = await authenticateRequest(request, env);
    if (!auth.ok) return withCors(auth.response);
    const context = auth.context;
    if (url.pathname === '/api/auth/me' && request.method === 'GET') return handleAuthMe(env, context);
    if (url.pathname === '/api/v1/projects' && request.method === 'GET') return handleProjects(env, context);
    const workOperations = await handleWorkOperationsApi(request, env, context, url);
    if (workOperations) return workOperations;
    const farmOperations = await handleFarmOperationsApi(request, env, context, url);
    if (farmOperations) return farmOperations;
    const operational = await handleOperationalApi(request, env, context, url);
    if (operational) return operational;
    const evidenceConflict = await handleEvidenceConflictApi(request, env, context, url);
    if (evidenceConflict) return evidenceConflict;
    if (url.pathname === '/api/sync/ingest' && request.method === 'POST') return handleSyncIngest(request, env, context);
    if (url.pathname === '/api/schemas/latest' && request.method === 'GET') return handleSchemasLatest(url, env, context);
    if (url.pathname === '/api/v1/templates' && request.method === 'GET') return handleTemplates(env, context, url);
    if (url.pathname.startsWith('/models/') && url.pathname.endsWith('.onnx')) return handleModelDownload(url, env);
    return new Response('Not found', { status: 404, headers: corsHeaders });
  },
};

async function handleAuthMe(env, context) {
  const user = await env.DB.prepare(`SELECT id, name, email, phone, role, status, organization_id, created_at FROM users WHERE id = ? LIMIT 1`).bind(context.userId).first();
  const organization = await env.DB.prepare(`SELECT id, name, status FROM organizations WHERE id = ? LIMIT 1`).bind(context.organizationId).first();
  if (!user || !organization) return json({ error: 'session_context_not_found' }, 404);
  return json({ user, organization });
}

async function handleProjects(env, context) {
  const { results } = await env.DB.prepare(`
    SELECT p.id, p.name, p.project_type, p.status, p.configuration_json, p.created_at, p.updated_at
    FROM projects p
    LEFT JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ? AND pm.status = 'ACTIVE'
    WHERE p.organization_id = ?
      AND p.status = 'ACTIVE'
      AND (pm.user_id IS NOT NULL OR ? IN ('OWNER', 'ADMIN'))
    ORDER BY p.name ASC, p.id ASC
  `).bind(context.userId, context.organizationId, context.role).all();
  return json({ projects: results || [] });
}

export async function handleSyncIngest(request, env, context) {
  const entityType = request.headers.get('X-Entity-Type');
  const table = tableForEntity(entityType);
  const idField = idFieldForEntity(entityType);
  if (!table || !idField || !SUPPORTED_ENTITIES.includes(entityType)) return json({ status: 'REJECTED', reason: 'unknown_entity_type' }, 400);
  const idempotencyKey = request.headers.get('Idempotency-Key')?.trim();
  if (!idempotencyKey) return json({ status: 'REJECTED', reason: 'missing_idempotency_key' }, 400);
  if (idempotencyKey.length > 200) return json({ status: 'REJECTED', reason: 'idempotency_key_too_long' }, 400);
  let payload;
  try { payload = await request.json(); } catch { return json({ status: 'REJECTED', reason: 'invalid_json' }, 400); }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return json({ status: 'REJECTED', reason: 'invalid_payload' }, 400);
  const projectId = request.headers.get('X-Project-ID') || payload.project_id;
  const permission = entityType === 'SCHEMA' ? 'manage' : 'write';
  const access = await requireProjectAccess(context, projectId, env, permission);
  if (!access.ok) return withCors(access.response);
  const entityId = payload[idField];
  if (!entityId) return json({ status: 'REJECTED', reason: 'missing_entity_id' }, 400);
  if (payload.action && !['CREATE', 'UPDATE'].includes(payload.action)) return json({ status: 'REJECTED', reason: 'unsupported_operation' }, 400);
  payload.organization_id = context.organizationId;
  payload.project_id = projectId;
  payload.updated_by = context.userId;
  if (entityType === 'SURVEY') {
    const suppliedProof = typeof payload.merkle_proof_hash === 'string' ? payload.merkle_proof_hash : '';
    if (suppliedProof.startsWith('v2:')) {
      const expectedProof = `v2:${await sha256Hex(surveyProofV2Payload(payload))}`;
      if (expectedProof !== suppliedProof) return json({ status: 'REJECTED', reason: 'tampered_data', proof_version: 2 }, 422);
    } else if (/^[a-f0-9]{64}$/i.test(suppliedProof)) {
      // Backward compatibility: accept legacy v1 proofs for already-captured offline surveys.
      const expectedProof = await sha256Hex(surveyMerklePayload(payload));
      if (expectedProof !== suppliedProof) return json({ status: 'REJECTED', reason: 'tampered_data', proof_version: 1 }, 422);
    } else {
      return json({ status: 'REJECTED', reason: 'unsupported_proof_version' }, 422);
    }
  }
  if (entityType === 'SURVEY') {
    if (typeof payload.form_data_json !== 'string') {
      return json({ status: 'REJECTED', reason: 'invalid_survey_schema_or_answers' }, 422);
    }
    const schemaRow = await env.DB.prepare(`SELECT schema_json FROM survey_schemas WHERE schema_id = ? AND version = ? AND organization_id = ? AND (project_id IS NULL OR project_id = ?) LIMIT 1`)
      .bind(payload.schema_id, Number(payload.schema_version), context.organizationId, projectId).first();
    if (!schemaRow) return json({ status: 'REJECTED', reason: 'survey_schema_not_found' }, 422);
    const answerValidation = validateSurveyAnswers(schemaRow.schema_json, payload.form_data_json);
    if (!answerValidation.ok) {
      return json({ status: 'REJECTED', reason: answerValidation.reason, field: answerValidation.field }, 422);
    }
    const projectionValidation = validateSurveyAnswerProjection(payload);
    if (!projectionValidation.ok) {
      return json({ status: 'REJECTED', reason: projectionValidation.reason, field: projectionValidation.field }, 422);
    }
  }
  if (entityType === 'PLOT') {
    const geometry = normalizePlotGeometry(payload.geometry_type, payload.geojson_data, payload.area_hectares);
    if (!geometry.ok) return json({ status: 'REJECTED', reason: geometry.reason }, 422);
    payload.geojson_data = geometry.geojsonData;
    payload.area_hectares = geometry.areaHectares;
  }
  if (['FARM','FARMER_FARM','FARM_PLOT','CROP_CYCLE','PRODUCTION_RECORD'].includes(entityType)) {
    const validation = await validateFarmSyncResource(env, context, projectId, entityType, payload);
    if (validation) return json({ status: 'REJECTED', reason: validation.error, field: validation.field }, validation.status || 422);
  }
  try {
    const replay = await env.DB.prepare(`SELECT sync_event_id, status, client_version, error_json, payload_json, entity_type, entity_id FROM sync_events WHERE organization_id = ? AND project_id = ? AND idempotency_key = ? LIMIT 1`).bind(context.organizationId, projectId, idempotencyKey).first();
    if (replay) return replayResponse(replay, entityType, entityId, payload);
    const existingQuery = entityType === 'SCHEMA'
      ? `SELECT * FROM survey_schemas WHERE schema_id = ? ORDER BY version DESC LIMIT 1`
      : `SELECT * FROM ${table} WHERE ${idField} = ? LIMIT 1`;
    const existing = await env.DB.prepare(existingQuery).bind(entityId).first();
    if (existing && (existing.organization_id !== context.organizationId || existing.project_id !== projectId)) return json({ status: 'REJECTED', reason: 'tenant_boundary_violation' }, 403);
    if (entityType === 'FARMER' && existing?.deleted_at) return json({ status: 'REJECTED', reason: 'resource_deleted' }, 404);
    if (entityType === 'PLOT') {
      payload.eudr_deforestation_risk = derivePlotRisk(payload.geometry_type, payload.area_hectares, existing?.eudr_deforestation_risk || 'UNKNOWN');
    }

    // Client sync payloads contain local row metadata. Rebuild server-owned
    // tenancy, actor, lifecycle and synchronization fields from trusted context.
    const serverNow = new Date().toISOString();
    payload.organization_id = context.organizationId;
    payload.project_id = projectId;
    payload.created_by = existing ? existing.created_by : context.userId;
    payload.updated_by = context.userId;
    payload.created_at = existing ? existing.created_at : serverNow;
    payload.updated_at = serverNow;
    payload.sync_status = 'SYNCED';
    payload.device_id = request.headers.get('X-Device-ID') || context.deviceId || null;
    if (entityType === 'FARMER') payload.deleted_at = existing?.deleted_at || null;

    const referenceCandidate = { ...(existing || {}), ...payload };
    if (!(await syncReferencesBelongToProject(env, context, projectId, entityType, referenceCandidate))) {
      return json({ status: 'REJECTED', reason: 'reference_not_found' }, 404);
    }
    if (payload.version !== undefined && (!Number.isInteger(Number(payload.version)) || Number(payload.version) < 1)) {
      return json({ status: 'REJECTED', reason: 'invalid_entity_version' }, 422);
    }
    if (!existing && payload.version !== undefined && Number(payload.version) !== 1) {
      return json({ status: 'REJECTED', reason: 'invalid_initial_entity_version' }, 422);
    }
    if (entityType === 'SCHEMA' && existing && Number(payload.version) > Number(existing.version) + 1) {
      return json({ status: 'REJECTED', reason: 'schema_version_gap', latest_version: Number(existing.version) }, 422);
    }
    if (!existing) payload.version = 1;
    const incomingVersion = normalizeVersion(payload.version, 1);
    const currentVersion = existing ? normalizeVersion(existing.version, 1) : null;
    const operation = existing ? 'UPDATE' : 'CREATE';
    const eventId = crypto.randomUUID();
    const receivedAt = new Date().toISOString();
    const payloadJson = JSON.stringify(payload);
    if (existing && incomingVersion <= currentVersion) {
      const conflictId = crypto.randomUUID();
      const conflictError = { reason: 'stale_version', conflict_id: conflictId, server_version: currentVersion, incoming_version: incomingVersion };
      const conflictStmt = env.DB.prepare(`INSERT INTO conflicts (conflict_id, organization_id, project_id, entity_type, entity_id, incoming_event_id, current_version, incoming_version, current_payload_json, incoming_payload_json, resolution_status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', ?)`).bind(conflictId, context.organizationId, projectId, entityType, entityId, eventId, currentVersion, incomingVersion, JSON.stringify(existing), payloadJson, receivedAt);
      const eventStmt = env.DB.prepare(`INSERT INTO sync_events (sync_event_id, idempotency_key, organization_id, project_id, actor_id, device_id, entity_type, entity_id, operation, client_version, payload_json, received_at, status, error_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'CONFLICT', ?)`).bind(eventId, idempotencyKey, context.organizationId, projectId, context.userId, payload.device_id || null, entityType, entityId, operation, String(incomingVersion), payloadJson, receivedAt, JSON.stringify(conflictError));
      const auditStmt = auditStatement(env.DB, context, projectId, entityType, entityId, 'SYNC_CONFLICT', { conflict_id: conflictId, incoming_version: incomingVersion, current_version: currentVersion, sync_event_id: eventId, device_id: payload.device_id });
      await env.DB.batch([conflictStmt, eventStmt, auditStmt]);
      return json({ status: 'CONFLICT', reason: 'stale_version', conflict_id: conflictId, event_id: eventId, server_version: currentVersion }, 409);
    }
    const upsertStmt = buildUpsertStatement(env.DB, entityType, table, idField, payload);
    const eventStmt = env.DB.prepare(`INSERT INTO sync_events (sync_event_id, idempotency_key, organization_id, project_id, actor_id, device_id, entity_type, entity_id, operation, client_version, payload_json, received_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'RECEIVED')`).bind(eventId, idempotencyKey, context.organizationId, projectId, context.userId, payload.device_id || null, entityType, entityId, operation, String(incomingVersion), payloadJson, receivedAt);
    // Keep the entity write, APPLIED transition, and audit record in one
    // D1 transaction. The status transition is conditional on the immediately
    // preceding upsert changing one row; failed/racing writes remain RECEIVED
    // until the conflict/rejection path records their final outcome.
    const appliedEventStmt = env.DB.prepare(`UPDATE sync_events SET status = 'APPLIED', applied_at = datetime('now') WHERE sync_event_id = ? AND changes() = 1`).bind(eventId);
    const auditStmt = auditStatement(env.DB, context, projectId, entityType, entityId, `SYNC_${operation}`, { version: incomingVersion, sync_event_id: eventId, device_id: payload.device_id }, true);
    const writeResults = await env.DB.batch([eventStmt, upsertStmt, appliedEventStmt, auditStmt]);
    // D1 executes the conditional upsert atomically. A zero-change result means
    // another sync request advanced/created the row after our initial read.
    const appliedChanges = Number(writeResults?.[2]?.meta?.changes ?? writeResults?.[2]?.changes ?? 1);
    if (appliedChanges === 0) {
      const latestQuery = entityType === 'SCHEMA'
        ? `SELECT * FROM survey_schemas WHERE schema_id = ? ORDER BY version DESC LIMIT 1`
        : `SELECT * FROM ${table} WHERE ${idField} = ? LIMIT 1`;
      const latest = await env.DB.prepare(latestQuery).bind(entityId).first();
      // A concurrent insert may have been won by another tenant after the
      // initial ownership read. Never turn that row into this tenant's conflict
      // payload or allow a version race to cross the tenant boundary.
      if (latest && (latest.organization_id !== context.organizationId || latest.project_id !== projectId)) {
        const rejection = { reason: 'tenant_boundary_violation' };
        const rejectedEventStmt = env.DB.prepare(`UPDATE sync_events SET status = 'REJECTED', error_json = ? WHERE sync_event_id = ?`).bind(JSON.stringify(rejection), eventId);
        const auditStmt = auditStatement(env.DB, context, projectId, entityType, entityId, 'SYNC_REJECTED', { reason: 'tenant_boundary_violation', sync_event_id: eventId, device_id: payload.device_id });
        await env.DB.batch([rejectedEventStmt, auditStmt]);
        return json({ status: 'REJECTED', reason: 'tenant_boundary_violation' }, 403);
      }
      const latestVersion = normalizeVersion(latest?.version, currentVersion || 1);
      const conflictId = crypto.randomUUID();
      const conflictError = { reason: 'concurrent_version_conflict', conflict_id: conflictId, server_version: latestVersion, incoming_version: incomingVersion };
      const conflictStmt = env.DB.prepare(`INSERT INTO conflicts (conflict_id, organization_id, project_id, entity_type, entity_id, incoming_event_id, current_version, incoming_version, current_payload_json, incoming_payload_json, resolution_status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', ?)`).bind(conflictId, context.organizationId, projectId, entityType, entityId, eventId, latestVersion, incomingVersion, JSON.stringify(latest || {}), payloadJson, receivedAt);
      const rejectedEventStmt = env.DB.prepare(`UPDATE sync_events SET status = 'CONFLICT', error_json = ? WHERE sync_event_id = ?`).bind(JSON.stringify(conflictError), eventId);
      const auditStmt = auditStatement(env.DB, context, projectId, entityType, entityId, 'SYNC_CONFLICT', { conflict_id: conflictId, incoming_version: incomingVersion, current_version: latestVersion, sync_event_id: eventId, device_id: payload.device_id });
      await env.DB.batch([conflictStmt, rejectedEventStmt, auditStmt]);
      return json({ status: 'CONFLICT', reason: 'concurrent_version_conflict', conflict_id: conflictId, event_id: eventId, server_version: latestVersion }, 409);
    }
    return json({ status: 'SUCCESS', event_id: eventId, version: incomingVersion });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      const replay = await env.DB.prepare(`SELECT sync_event_id, status, client_version, error_json, payload_json, entity_type, entity_id FROM sync_events WHERE organization_id = ? AND project_id = ? AND idempotency_key = ? LIMIT 1`).bind(context.organizationId, projectId, idempotencyKey).first();
      if (replay) return replayResponse(replay, entityType, entityId, payload);
    }
    return json({ status: 'ERROR', reason: String(err.message || err) }, 500);
  }
}

function replayResponse(event, entityType, entityId, incomingPayload) {
  if (event.entity_type && event.entity_type !== entityType) return json({ status: 'REJECTED', reason: 'idempotency_key_reused' }, 409);
  if (event.entity_id && event.entity_id !== entityId) return json({ status: 'REJECTED', reason: 'idempotency_key_reused' }, 409);
  if (incomingPayload && event.payload_json) {
    let storedPayload;
    try { storedPayload = JSON.parse(event.payload_json); } catch { return json({ status: 'ERROR', reason: 'idempotency_record_invalid' }, 500); }
    if (canonicalClientPayload(storedPayload) !== canonicalClientPayload(incomingPayload)) {
      return json({ status: 'REJECTED', reason: 'idempotency_key_reused' }, 409);
    }
  }
  let detail = {};
  try { detail = event.error_json ? JSON.parse(event.error_json) : {}; } catch { detail = {}; }
  let version = Number(event.client_version || 1);
  try { version = Number(event.client_version || JSON.parse(event.payload_json || '{}').version || 1); } catch {}
  if (event.status === 'CONFLICT') return json({ status: 'CONFLICT', reason: detail.reason || 'stale_version', conflict_id: detail.conflict_id, event_id: event.sync_event_id, server_version: detail.server_version }, 409);
  if (event.status === 'APPLIED') return json({ status: 'SUCCESS', event_id: event.sync_event_id, version });
  if (event.status === 'REJECTED') return json({ status: 'REJECTED', event_id: event.sync_event_id, ...detail }, 422);
  return json({ status: 'RECEIVED', event_id: event.sync_event_id, version }, 202);
}

function canonicalClientPayload(payload) {
  const serverFields = new Set(['organization_id', 'project_id', 'created_by', 'updated_by', 'created_at', 'updated_at', 'deleted_at', 'sync_status', 'device_id', 'eudr_deforestation_risk']);
  const normalize = value => {
    if (Array.isArray(value)) return value.map(normalize);
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.keys(value).filter(key => !serverFields.has(key)).sort().map(key => [key, normalize(value[key])]));
  };
  return JSON.stringify(normalize(payload));
}

function normalizeVersion(value, fallback) { const parsed = Number(value); return Number.isInteger(parsed) && parsed >= 1 ? parsed : fallback; }

export async function syncReferencesBelongToProject(env, context, projectId, entityType, entity) {
  if (entityType === 'PLOT' || entityType === 'SURVEY') {
    if (entity.farmer_id) {
      const farmer = await env.DB.prepare(`SELECT farmer_id FROM farmers WHERE farmer_id = ? AND organization_id = ? AND project_id = ? AND deleted_at IS NULL LIMIT 1`)
        .bind(entity.farmer_id, context.organizationId, projectId).first();
      if (!farmer) return false;
    } else if (entityType === 'SURVEY') {
      return false;
    }
  }

  if (entityType === 'FARMER_FARM') {
    const farmer = await env.DB.prepare('SELECT farmer_id FROM farmers WHERE farmer_id = ? AND organization_id = ? AND project_id = ? AND deleted_at IS NULL LIMIT 1').bind(entity.farmer_id,context.organizationId,projectId).first();
    const farm = await env.DB.prepare('SELECT farm_id FROM farms WHERE farm_id = ? AND organization_id = ? AND project_id = ? LIMIT 1').bind(entity.farm_id,context.organizationId,projectId).first();
    if (!farmer || !farm) return false;
  }
  if (['FARM_PLOT','CROP_CYCLE','PRODUCTION_RECORD'].includes(entityType)) {
    const farm = await env.DB.prepare('SELECT farm_id FROM farms WHERE farm_id = ? AND organization_id = ? AND project_id = ? LIMIT 1').bind(entity.farm_id,context.organizationId,projectId).first();
    if (!farm) return false;
    if (entity.plot_id) {
      const plot = await env.DB.prepare('SELECT plot_id FROM plots WHERE plot_id = ? AND organization_id = ? AND project_id = ? LIMIT 1').bind(entity.plot_id,context.organizationId,projectId).first();
      if (!plot) return false;
      if (entityType !== 'FARM_PLOT') {
        const link = await env.DB.prepare('SELECT farm_plot_id FROM farm_plots WHERE farm_id = ? AND plot_id = ? AND organization_id = ? AND project_id = ? AND valid_to IS NULL LIMIT 1').bind(entity.farm_id,entity.plot_id,context.organizationId,projectId).first();
        if (!link) return false;
      }
    }
    if (entityType === 'PRODUCTION_RECORD' && entity.cycle_id) {
      const cycle = await env.DB.prepare('SELECT cycle_id,farm_id,plot_id FROM crop_cycles WHERE cycle_id = ? AND organization_id = ? AND project_id = ? LIMIT 1').bind(entity.cycle_id,context.organizationId,projectId).first();
      if (!cycle || cycle.farm_id !== entity.farm_id || (entity.plot_id && cycle.plot_id && cycle.plot_id !== entity.plot_id)) return false;
    }
  }
  if (entityType === 'SURVEY') {
    if (entity.plot_id) {
      const plot = await env.DB.prepare(`SELECT plot_id, farmer_id FROM plots WHERE plot_id = ? AND organization_id = ? AND project_id = ? LIMIT 1`)
        .bind(entity.plot_id, context.organizationId, projectId).first();
      if (!plot || (entity.farmer_id && plot.farmer_id && plot.farmer_id !== entity.farmer_id)) return false;
    }
    if (!entity.schema_id || !Number.isInteger(Number(entity.schema_version))) return false;
    const schema = await env.DB.prepare(`SELECT schema_id FROM survey_schemas WHERE schema_id = ? AND version = ? AND organization_id = ? AND (project_id IS NULL OR project_id = ?) LIMIT 1`)
      .bind(entity.schema_id, Number(entity.schema_version), context.organizationId, projectId).first();
    if (!schema) return false;

    // agent_id records the field operator responsible for the survey. It must
    // resolve to an active operational member of this same project; a client
    // cannot attribute a survey to a removed, unrelated, or read-only member.
    // A survey must be attributed to the authenticated operator, not merely
    // another valid member selected by a client-controlled payload.
    if (!entity.agent_id || String(entity.agent_id) !== String(context.userId)) return false;
    const agent = await env.DB.prepare(`SELECT user_id FROM project_members WHERE project_id = ? AND user_id = ? AND status = 'ACTIVE' AND role IN ('MANAGER', 'FIELD_AGENT') LIMIT 1`)
      .bind(projectId, context.userId).first();
    if (!agent) return false;
  }

  return true;
}

function buildUpsertStatement(db, entityType, table, idField, payload) {
  const columns = ALLOWED_COLUMNS[entityType].filter(c => Object.prototype.hasOwnProperty.call(payload, c));
  if (!columns.includes(idField)) throw new Error('missing_allowed_id');
  const placeholders = columns.map(() => '?').join(', ');
  const updates = columns.filter(c => c !== idField).map(c => `${c} = excluded.${c}`).join(', ');
  if (entityType === 'SCHEMA') {
    // Published schema versions are immutable. A duplicate version is a
    // no-op; the caller records a version conflict rather than rewriting it.
    return db.prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders}) ON CONFLICT (schema_id, version) DO NOTHING`).bind(...columns.map(c => payload[c]));
  }
  const conflict = `(${idField})`;
  const stmt = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders}) ON CONFLICT ${conflict} DO UPDATE SET ${updates} WHERE ${table}.version < excluded.version AND ${table}.organization_id = excluded.organization_id AND ${table}.project_id IS excluded.project_id`;
  return db.prepare(stmt).bind(...columns.map(c => payload[c]));
}

const ALLOWED_COLUMNS = {
  FARMER: ['farmer_id','national_id','first_name','last_name','phone_number','gender','date_of_birth','village_name','cooperative_id','qr_code_hash','biometric_voice_hash','credit_score','sync_status','created_at','updated_at','deleted_at','organization_id','project_id','created_by','updated_by','device_id','version'],
  PLOT: ['plot_id','farmer_id','plot_code','plot_name','area_hectares','elevation_meters','slope_percentage','geometry_type','geojson_data','eudr_deforestation_risk','primary_crop','planting_year','sync_status','created_at','updated_at','organization_id','project_id','created_by','updated_by','device_id','version'],
  SURVEY: ['survey_id','plot_id','farmer_id','agent_id','schema_id','schema_version','estimated_yield_kg','actual_harvest_kg','pest_infestation_level','survey_duration_seconds','form_data_json','confidence_rating','photo_manifest_json','merkle_proof_hash','gps_latitude','gps_longitude','gps_accuracy_meters','sync_status','created_at','updated_at','organization_id','project_id','created_by','updated_by','device_id','version'],
  SCHEMA: ['schema_id','version','title','description','schema_json','is_active','created_at','updated_at','organization_id','project_id','created_by'],
  FARM: ['farm_id','farm_name','local_reference','locality','administrative_area','country_code','approximate_area_ha','area_source','latitude','longitude','notes','version','created_by','updated_by','device_id','created_at','updated_at','organization_id','project_id'],
  FARMER_FARM: ['relationship_id','farmer_id','farm_id','relationship_type','valid_from','valid_to','source','notes','version','created_by','updated_by','device_id','created_at','updated_at','organization_id','project_id'],
  FARM_PLOT: ['farm_plot_id','farm_id','plot_id','valid_from','valid_to','source','notes','version','created_by','updated_by','device_id','created_at','updated_at','organization_id','project_id'],
  CROP_CYCLE: ['cycle_id','farm_id','plot_id','crop_name','variety','season_label','planting_date','expected_harvest_date','actual_harvest_date','status','source','notes','version','created_by','updated_by','device_id','created_at','updated_at','organization_id','project_id'],
  PRODUCTION_RECORD: ['production_id','cycle_id','farm_id','plot_id','record_type','product_name','quantity','unit','period_start','period_end','quality_grade','source','evidence_reference','notes','recorded_at','version','created_by','updated_by','device_id','created_at','updated_at','organization_id','project_id'],
};

function auditStatement(db, context, projectId, entityType, entityId, action, detail, onlyIfEventApplied = false) {
  const sql = onlyIfEventApplied
    ? `INSERT INTO audit_log (entity_type, entity_id, action, actor_id, organization_id, project_id, device_id, detail_json) SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM sync_events WHERE sync_event_id = ? AND status = 'APPLIED')`
    : `INSERT INTO audit_log (entity_type, entity_id, action, actor_id, organization_id, project_id, device_id, detail_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
  const values = [entityType, entityId, action, context.userId, context.organizationId, projectId, detail?.device_id || null, JSON.stringify(detail || {})];
  if (onlyIfEventApplied) values.push(detail.sync_event_id);
  return db.prepare(sql).bind(...values);
}

export async function handleSchemasLatest(url, env, context) {
  const schemaId = url.searchParams.get('schema_id');
  const projectId = url.searchParams.get('project_id');
  if (!schemaId) return json({ error: 'schema_id_required' }, 400);
  if (projectId) { const access = await requireProjectAccess(context, projectId, env, 'read'); if (!access.ok) return withCors(access.response); }
  const row = await env.DB.prepare(`SELECT * FROM survey_schemas WHERE schema_id = ? AND organization_id = ? AND is_active = 1 AND (project_id IS NULL OR project_id = ?) ORDER BY CASE WHEN project_id = ? THEN 0 ELSE 1 END, version DESC LIMIT 1`).bind(schemaId, context.organizationId, projectId, projectId).first();
  if (!row) return json({ error: 'not_found' }, 404);
  return json(row);
}

export async function handleTemplates(env, context, url = new URL('https://worker.test/api/v1/templates')) {
  const projectId = url.searchParams.get('project_id');
  if (projectId) { const access = await requireProjectAccess(context, projectId, env, 'read'); if (!access.ok) return withCors(access.response); }
  try {
    const { results } = await env.DB.prepare(`SELECT schema_id AS template_id, title AS name, schema_json AS manifest, version, created_at, updated_at FROM survey_schemas WHERE is_active = 1 AND organization_id = ? AND (project_id IS NULL OR project_id = ?) ORDER BY version DESC, created_at DESC`).bind(context.organizationId, projectId).all();
    return json(results || []);
  } catch {
    const fallback = await env.DB.prepare(`SELECT * FROM marketplace_templates WHERE organization_id = ? AND (project_id IS NULL OR project_id = ?)`).bind(context.organizationId, projectId).all();
    return json(fallback.results || []);
  }
}

async function handleModelDownload(url, env) {
  const key = url.pathname.replace(/^\/models\//, '');
  const object = await env.MODELS.get(key);
  if (!object) return new Response('Not found', { status: 404, headers: corsHeaders });
  return new Response(object.body, { headers: { 'Content-Type': 'application/octet-stream', ...corsHeaders } });
}

function withCors(response) {
  const headers = new Headers(response.headers);
  Object.entries(corsHeaders).forEach(([k, v]) => headers.set(k, v));
  return new Response(response.body, { status: response.status, headers });
}

function json(body, status = 200) { return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...corsHeaders } }); }
function isUniqueConstraintError(err) { return /unique|constraint/i.test(String(err?.message || err)); }
