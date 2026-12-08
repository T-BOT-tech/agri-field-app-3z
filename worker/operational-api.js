import { requireProjectAccess } from './auth.js';
import { derivePlotRisk, normalizePlotGeometry } from '@agri-field/shared';

const RESOURCE_CONFIG = {
  farmers: {
    table: 'farmers', id: 'farmer_id', fields: ['farmer_id','national_id','first_name','last_name','phone_number','gender','date_of_birth','village_name','cooperative_id','qr_code_hash','biometric_voice_hash','credit_score','sync_status','created_at','updated_at','deleted_at','organization_id','project_id','created_by','updated_by','device_id','version'],
    required: ['first_name','last_name','village_name'],
  },
  plots: {
    table: 'plots', id: 'plot_id', fields: ['plot_id','farmer_id','plot_code','plot_name','area_hectares','elevation_meters','slope_percentage','geometry_type','geojson_data','eudr_deforestation_risk','primary_crop','planting_year','sync_status','created_at','updated_at','organization_id','project_id','created_by','updated_by','device_id','version'],
    required: ['area_hectares','geometry_type','geojson_data'],
  },
  surveys: {
    table: 'surveys', id: 'survey_id', fields: ['survey_id','plot_id','farmer_id','agent_id','schema_id','schema_version','estimated_yield_kg','actual_harvest_kg','pest_infestation_level','survey_duration_seconds','form_data_json','confidence_rating','photo_manifest_json','merkle_proof_hash','gps_latitude','gps_longitude','gps_accuracy_meters','sync_status','created_at','updated_at','organization_id','project_id','created_by','updated_by','device_id','version'],
    required: [],
  },
};

export async function handleOperationalApi(request, env, context, url) {
  const match = url.pathname.match(/^\/api\/v1\/(farmers|plots|surveys)(?:\/([^/]+))?$/);
  if (!match) return null;
  const resource = match[1];
  const id = match[2] || null;
  const config = RESOURCE_CONFIG[resource];

  const projectId = url.searchParams.get('project_id') || request.headers.get('X-Project-ID');
  if (!projectId) return json({ error: 'project_id_required' }, 400);
  const permission = request.method === 'GET' ? 'read' : request.method === 'DELETE' ? 'manage' : 'write';
  const access = await requireProjectAccess(context, projectId, env, permission);
  if (!access.ok) return withCors(access.response);

  if (request.method === 'GET') return listOrGet(env, context, url, config, projectId, id);
  if (resource === 'surveys') return json({ error: 'method_not_allowed' }, 405);
  if (request.method === 'POST' && !id) return create(request, env, context, config, projectId);
  if (request.method === 'PUT' && id) return update(request, env, context, config, projectId, id);
  if (request.method === 'DELETE' && id) return remove(request, env, context, config, projectId, id);
  return json({ error: 'method_not_allowed' }, 405);
}

async function listOrGet(env, context, url, config, projectId, id) {
  const deletedFilter = config.table === 'farmers' ? ' AND deleted_at IS NULL' : '';
  if (id) {
    const row = await env.DB.prepare(`SELECT ${config.fields.join(', ')} FROM ${config.table} WHERE ${config.id} = ? AND organization_id = ? AND project_id = ?${deletedFilter} LIMIT 1`).bind(id, context.organizationId, projectId).first();
    if (!row) return json({ error: 'not_found' }, 404);
    return json(row);
  }
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit') || 50), 1), 100);
  const offset = Math.max(Number(url.searchParams.get('offset') || 0), 0);
  const { results } = await env.DB.prepare(`SELECT ${config.fields.join(', ')} FROM ${config.table} WHERE organization_id = ? AND project_id = ?${deletedFilter} ORDER BY updated_at DESC, ${config.id} DESC LIMIT ? OFFSET ?`).bind(context.organizationId, projectId, limit, offset).all();
  return json({ data: results || [], limit, offset });
}

const SERVER_MANAGED_FIELDS = new Set([
  'organization_id', 'project_id', 'created_by', 'updated_by', 'created_at',
  'updated_at', 'deleted_at', 'sync_status', 'device_id', 'version', 'eudr_deforestation_risk',
]);

async function create(request, env, context, config, projectId) {
  const body = await parseJson(request);
  if (!body.ok) return body.response;
  for (const field of config.required) if (body.value[field] === undefined || body.value[field] === null || body.value[field] === '') return json({ error: 'missing_field', field }, 400);
  if (config.table === 'plots' && Object.prototype.hasOwnProperty.call(body.value, 'eudr_deforestation_risk')) {
    return json({ error: 'field_managed_by_server', field: 'eudr_deforestation_risk' }, 400);
  }
  if (config.table === 'plots') {
    const geometry = normalizePlotGeometry(body.value.geometry_type, body.value.geojson_data, body.value.area_hectares);
    if (!geometry.ok) return json({ error: geometry.reason }, 422);
    body.value.geojson_data = geometry.geojsonData;
    body.value.area_hectares = geometry.areaHectares;
    if (body.value.farmer_id) {
      const farmer = await findFarmer(env, context, projectId, body.value.farmer_id);
      if (!farmer) return json({ error: 'farmer_not_found' }, 404);
    }
  }
  const id = String(body.value[config.id] || crypto.randomUUID());
  const now = new Date().toISOString();
  const values = Object.fromEntries(config.fields
    .filter((field) => !SERVER_MANAGED_FIELDS.has(field) && Object.prototype.hasOwnProperty.call(body.value, field))
    .map((field) => [field, body.value[field]]));
  Object.assign(values, {
    [config.id]: id,
    organization_id: context.organizationId,
    project_id: projectId,
    created_by: context.userId,
    updated_by: context.userId,
    created_at: now,
    updated_at: now,
    version: 1,
    sync_status: 'PENDING',
    device_id: request.headers.get('X-Device-ID') || context.deviceId || null,
  });
  if (config.table === 'farmers') values.deleted_at = null;
  if (config.table === 'plots') values.eudr_deforestation_risk = derivePlotRisk(values.geometry_type, values.area_hectares, 'UNKNOWN');
  const columns = config.fields.filter((field) => Object.prototype.hasOwnProperty.call(values, field));
  const placeholders = columns.map(() => '?').join(', ');
  try {
    const insert = env.DB.prepare(`INSERT INTO ${config.table} (${columns.join(', ')}) VALUES (${placeholders})`).bind(...columns.map((field) => values[field]));
    await env.DB.batch([insert, auditStatement(env.DB, context, projectId, config.table.toUpperCase(), id, 'CREATE', { device_id: values.device_id })]);
  } catch (err) {
    if (/unique|constraint/i.test(String(err.message || err))) return json({ error: 'conflict', detail: 'resource_already_exists' }, 409);
    return json({ error: 'create_failed' }, 500);
  }
  return json(values, 201);
}

async function update(request, env, context, config, projectId, id) {
  const body = await parseJson(request);
  if (!body.ok) return body.response;
  const current = await env.DB.prepare(`SELECT ${config.fields.join(', ')} FROM ${config.table} WHERE ${config.id} = ? AND organization_id = ? AND project_id = ? LIMIT 1`).bind(id, context.organizationId, projectId).first();
  if (!current || (config.table === 'farmers' && current.deleted_at)) return json({ error: 'not_found' }, 404);
  let plotGeometryChanged = false;
  if (config.table === 'plots') {
    if (['geometry_type', 'geojson_data', 'area_hectares'].some((field) => Object.prototype.hasOwnProperty.call(body.value, field))) {
      plotGeometryChanged = true;
      const geometry = normalizePlotGeometry(
        body.value.geometry_type ?? current.geometry_type,
        body.value.geojson_data ?? current.geojson_data,
        body.value.area_hectares ?? current.area_hectares,
      );
      if (!geometry.ok) return json({ error: geometry.reason }, 422);
      body.value.geometry_type = body.value.geometry_type ?? current.geometry_type;
      body.value.geojson_data = geometry.geojsonData;
      body.value.area_hectares = geometry.areaHectares;
    }
  }
  if (config.table === 'plots' && body.value.farmer_id !== undefined) {
    const farmer = await findFarmer(env, context, projectId, body.value.farmer_id);
    if (!farmer) return json({ error: 'farmer_not_found' }, 404);
  }
  const expectedVersion = body.value.version === undefined ? Number(current.version || 1) : Number(body.value.version);
  const currentVersion = Number(current.version || 1);
  if (!Number.isInteger(expectedVersion) || expectedVersion !== currentVersion) return json({ error: 'version_conflict', current_version: currentVersion }, 409);
  const protectedFields = new Set([...SERVER_MANAGED_FIELDS].filter((field) => field !== 'version').concat(config.id));
  const attemptedProtectedField = config.fields.find((field) => protectedFields.has(field) && Object.prototype.hasOwnProperty.call(body.value, field));
  if (attemptedProtectedField) return json({ error: 'field_managed_by_server', field: attemptedProtectedField }, 400);
  const changes = config.fields.filter((field) => Object.prototype.hasOwnProperty.call(body.value, field) && !protectedFields.has(field));
  if (plotGeometryChanged) {
    body.value.eudr_deforestation_risk = derivePlotRisk(body.value.geometry_type, body.value.area_hectares, 'UNKNOWN');
    changes.push('eudr_deforestation_risk');
  }
  if (!changes.length) return json(current);
  const nextVersion = currentVersion + 1;
  const assignments = [...changes.map((field) => `${field} = ?`), 'updated_by = ?', 'updated_at = ?', 'version = ?'];
  const values = [...changes.map((field) => body.value[field]), context.userId, new Date().toISOString(), nextVersion, id, context.organizationId, projectId, currentVersion];
  const mutation = env.DB.prepare(`UPDATE ${config.table} SET ${assignments.join(', ')} WHERE ${config.id} = ? AND organization_id = ? AND project_id = ? AND version = ?`).bind(...values);
  const results = await env.DB.batch([mutation, auditStatement(env.DB, context, projectId, config.table.toUpperCase(), id, 'UPDATE', { version: nextVersion, device_id: request.headers.get('X-Device-ID') || context.deviceId || null }, true)]);
  if (!results[0]?.meta?.changes) return json({ error: 'version_conflict', current_version: currentVersion }, 409);
  const row = await env.DB.prepare(`SELECT ${config.fields.join(', ')} FROM ${config.table} WHERE ${config.id} = ? AND organization_id = ? AND project_id = ? LIMIT 1`).bind(id, context.organizationId, projectId).first();
  return json(row);
}

async function remove(request, env, context, config, projectId, id) {
  const current = await env.DB.prepare(`SELECT ${config.id}, version, deleted_at FROM ${config.table} WHERE ${config.id} = ? AND organization_id = ? AND project_id = ? LIMIT 1`).bind(id, context.organizationId, projectId).first();
  if (!current || (config.table === 'farmers' && current.deleted_at)) return json({ error: 'not_found' }, 404);
  const requestedVersion = request.headers.get('If-Match-Version');
  const currentVersion = Number(current.version || 1);
  if (requestedVersion !== null && Number(requestedVersion) !== currentVersion) return json({ error: 'version_conflict', current_version: currentVersion }, 409);
  if (config.table === 'plots') {
    const surveyDeps = await env.DB.prepare(`SELECT COUNT(*) AS count FROM surveys WHERE plot_id = ? AND organization_id = ? AND project_id = ?`).bind(id, context.organizationId, projectId).first();
    const evidenceDeps = await env.DB.prepare(`SELECT COUNT(*) AS count FROM evidence WHERE entity_type = 'PLOT' AND entity_id = ? AND organization_id = ? AND project_id = ?`).bind(id, context.organizationId, projectId).first();
    const dependentSurveys = Number(surveyDeps?.count || 0);
    const dependentEvidence = Number(evidenceDeps?.count || 0);
    if (dependentSurveys || dependentEvidence) {
      return json({ error: 'resource_has_dependents', dependencies: { surveys: dependentSurveys, evidence: dependentEvidence } }, 409);
    }
  }
  const now = new Date().toISOString();
  let mutation;
  if (config.table === 'farmers') {
    mutation = env.DB.prepare(`UPDATE farmers SET deleted_at = ?, updated_at = ?, updated_by = ?, version = version + 1 WHERE farmer_id = ? AND organization_id = ? AND project_id = ? AND version = ? AND deleted_at IS NULL`).bind(now, now, context.userId, id, context.organizationId, projectId, currentVersion);
  } else {
    mutation = env.DB.prepare(`DELETE FROM plots WHERE plot_id = ? AND organization_id = ? AND project_id = ? AND version = ? AND NOT EXISTS (SELECT 1 FROM surveys WHERE surveys.plot_id = plots.plot_id AND surveys.organization_id = plots.organization_id AND surveys.project_id = plots.project_id) AND NOT EXISTS (SELECT 1 FROM evidence WHERE evidence.entity_type = 'PLOT' AND evidence.entity_id = plots.plot_id AND evidence.organization_id = plots.organization_id AND evidence.project_id = plots.project_id)`).bind(id, context.organizationId, projectId, currentVersion);
  }
  const results = await env.DB.batch([mutation, auditStatement(env.DB, context, projectId, config.table.toUpperCase(), id, 'DELETE', { version: currentVersion, device_id: request.headers.get('X-Device-ID') || context.deviceId || null }, true)]);
  if (!results[0]?.meta?.changes) return json({ error: 'version_conflict', current_version: currentVersion }, 409);
  return json({ deleted: true, id });
}

async function findFarmer(env, context, projectId, farmerId) {
  return env.DB.prepare(`SELECT farmer_id FROM farmers WHERE farmer_id = ? AND organization_id = ? AND project_id = ? AND deleted_at IS NULL LIMIT 1`).bind(farmerId, context.organizationId, projectId).first();
}

function auditStatement(db, context, projectId, entityType, entityId, action, detail = {}, onlyIfPreviousChanged = false) {
  const sql = onlyIfPreviousChanged
    ? `INSERT INTO audit_log (entity_type, entity_id, action, actor_id, organization_id, project_id, device_id, detail_json) SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE changes() = 1`
    : `INSERT INTO audit_log (entity_type, entity_id, action, actor_id, organization_id, project_id, device_id, detail_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
  return db.prepare(sql).bind(entityType, entityId, action, context.userId, context.organizationId, projectId, detail?.device_id || context.deviceId || null, JSON.stringify(detail));
}

async function parseJson(request) {
  try {
    const value = await request.json();
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, response: json({ error: 'invalid_payload' }, 400) };
    return { ok: true, value };
  } catch { return { ok: false, response: json({ error: 'invalid_json' }, 400) }; }
}

function withCors(response) {
  const headers = new Headers(response.headers);
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Entity-Type, X-Project-ID, Idempotency-Key, X-Device-ID, If-Match-Version');
  return new Response(response.body, { status: response.status, headers });
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } });
}
