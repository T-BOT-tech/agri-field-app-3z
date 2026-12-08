import { requireProjectAccess } from './auth.js';

const RESOURCES = {
  farms: {
    table: 'farms', id: 'farm_id',
    fields: ['farm_id','farm_name','local_reference','locality','administrative_area','country_code','approximate_area_ha','area_source','latitude','longitude','notes','version','created_by','updated_by','device_id','created_at','updated_at'],
    required: [],
  },
  'farmer-farms': {
    table: 'farmer_farms', id: 'relationship_id',
    fields: ['relationship_id','farmer_id','farm_id','relationship_type','valid_from','valid_to','source','notes','version','created_by','updated_by','device_id','created_at','updated_at'],
    required: ['farmer_id','farm_id','relationship_type'],
  },
  'farm-plots': {
    table: 'farm_plots', id: 'farm_plot_id',
    fields: ['farm_plot_id','farm_id','plot_id','valid_from','valid_to','source','notes','version','created_by','updated_by','device_id','created_at','updated_at'],
    required: ['farm_id','plot_id'],
  },
  'crop-cycles': {
    table: 'crop_cycles', id: 'cycle_id',
    fields: ['cycle_id','farm_id','plot_id','crop_name','variety','season_label','planting_date','expected_harvest_date','actual_harvest_date','status','source','notes','version','created_by','updated_by','device_id','created_at','updated_at'],
    required: ['farm_id','crop_name'],
  },
  'production-records': {
    table: 'production_records', id: 'production_id',
    fields: ['production_id','cycle_id','farm_id','plot_id','record_type','product_name','quantity','unit','period_start','period_end','quality_grade','source','evidence_reference','notes','recorded_at','version','created_by','updated_by','device_id','created_at','updated_at'],
    required: ['farm_id','record_type','product_name','quantity','unit'],
  },
};
const SERVER_FIELDS = new Set(['organization_id','project_id','created_by','updated_by','created_at','updated_at','device_id','version']);
const RELATIONSHIP_TYPES = new Set(['OPERATOR_MANAGER','TENANT_LESSEE','OWNER_REPORTED','HOUSEHOLD','OTHER']);
const CYCLE_STATES = new Set(['PLANNED','PLANTED','GROWING','HARVESTED','CLOSED']);
const PRODUCTION_TYPES = new Set(['ESTIMATE','ACTUAL']);

export async function handleFarmOperationsApi(request, env, context, url) {
  const match = url.pathname.match(/^\/api\/v1\/(farms|farmer-farms|farm-plots|crop-cycles|production-records)(?:\/([^/]+))?$/);
  if (!match) return null;
  const resource = match[1], id = match[2] || null, config = RESOURCES[resource];
  const projectId = url.searchParams.get('project_id') || request.headers.get('X-Project-ID');
  if (!projectId) return json({ error: 'project_id_required' }, 400);
  const permission = request.method === 'GET' ? 'read' : request.method === 'DELETE' ? 'manage' : 'write';
  const access = await requireProjectAccess(context, projectId, env, permission);
  if (!access.ok) return withCors(access.response);
  if (request.method === 'GET') return listOrGet(env, context, url, config, projectId, id);
  if (request.method === 'POST' && !id) return create(request, env, context, config, projectId, resource);
  if (request.method === 'PUT' && id) return update(request, env, context, config, projectId, resource, id);
  if (request.method === 'DELETE' && id) return remove(request, env, context, config, projectId, resource, id);
  return json({ error: 'method_not_allowed' }, 405);
}

async function listOrGet(env, context, url, config, projectId, id) {
  const scope = 'organization_id = ? AND project_id = ?';
  if (id) {
    const row = await env.DB.prepare(`SELECT ${config.fields.join(', ')} FROM ${config.table} WHERE ${config.id} = ? AND ${scope} LIMIT 1`)
      .bind(id, context.organizationId, projectId).first();
    return row ? json(row) : json({ error: 'not_found' }, 404);
  }
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit') || 50), 1), 100);
  const offset = Math.max(Number(url.searchParams.get('offset') || 0), 0);
  const { results } = await env.DB.prepare(`SELECT ${config.fields.join(', ')} FROM ${config.table} WHERE ${scope} ORDER BY updated_at DESC, ${config.id} DESC LIMIT ? OFFSET ?`)
    .bind(context.organizationId, projectId, limit, offset).all();
  return json({ data: results || [], limit, offset });
}

async function create(request, env, context, config, projectId, resource) {
  const parsed = await parseJson(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.value;
  const unknown = Object.keys(body).find(field => !config.fields.includes(field) || SERVER_FIELDS.has(field));
  if (unknown) return json({ error: 'field_not_allowed', field: unknown }, 400);
  for (const field of config.required) {
    if (body[field] === undefined || body[field] === null || body[field] === '') return json({ error: 'missing_field', field }, 400);
  }
  const validation = await validateResource(env, context, projectId, resource, body, null);
  if (validation) return json({ error: validation.error, field: validation.field }, validation.status || 422);
  const id = String(body[config.id] || crypto.randomUUID());
  const now = new Date().toISOString();
  const values = { ...body, [config.id]: id, organization_id: context.organizationId, project_id: projectId,
    created_by: context.userId, updated_by: context.userId, device_id: request.headers.get('X-Device-ID') || context.deviceId || null,
    version: 1, created_at: now, updated_at: now };
  if (resource === 'crop-cycles' && !values.status) values.status = 'PLANNED';
  if (resource === 'production-records' && !values.recorded_at) values.recorded_at = now;
  const columns = config.fields.filter(field => Object.prototype.hasOwnProperty.call(values, field));
  const statement = env.DB.prepare(`INSERT INTO ${config.table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`)
    .bind(...columns.map(field => values[field]));
  try {
    await env.DB.batch([statement, audit(env.DB, context, projectId, config.table.toUpperCase(), id, 'CREATE', { version: 1 })]);
  } catch (error) {
    if (/unique|constraint/i.test(String(error?.message || error))) return json({ error: 'conflict', detail: 'resource_already_exists_or_active_link_exists' }, 409);
    return json({ error: 'create_failed' }, 500);
  }
  return json(values, 201);
}

async function update(request, env, context, config, projectId, resource, id) {
  const parsed = await parseJson(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.value;
  const unknown = Object.keys(body).find(field => !config.fields.includes(field) || (SERVER_FIELDS.has(field) && field !== 'version') || field === config.id);
  if (unknown) return json({ error: 'field_not_allowed', field: unknown }, 400);
  const current = await env.DB.prepare(`SELECT ${config.fields.join(', ')} FROM ${config.table} WHERE ${config.id} = ? AND organization_id = ? AND project_id = ? LIMIT 1`)
    .bind(id, context.organizationId, projectId).first();
  if (!current) return json({ error: 'not_found' }, 404);
  const expected = body.version === undefined ? Number(current.version || 1) : Number(body.version);
  const currentVersion = Number(current.version || 1);
  if (!Number.isInteger(expected) || expected !== currentVersion) return json({ error: 'version_conflict', current_version: currentVersion }, 409);
  const validation = await validateResource(env, context, projectId, resource, body, current);
  if (validation) return json({ error: validation.error, field: validation.field }, validation.status || 422);
  const changes = config.fields.filter(field => Object.prototype.hasOwnProperty.call(body, field) && field !== config.id && field !== 'version');
  if (!changes.length) return json(current);
  const nextVersion = currentVersion + 1, now = new Date().toISOString();
  const assignments = [...changes.map(field => `${field} = ?`), 'updated_by = ?', 'updated_at = ?', 'version = ?'];
  const values = [...changes.map(field => body[field]), context.userId, now, nextVersion, id, context.organizationId, projectId, currentVersion];
  const mutation = env.DB.prepare(`UPDATE ${config.table} SET ${assignments.join(', ')} WHERE ${config.id} = ? AND organization_id = ? AND project_id = ? AND version = ?`).bind(...values);
  const results = await env.DB.batch([mutation, audit(env.DB, context, projectId, config.table.toUpperCase(), id, 'UPDATE', { version: nextVersion }, true)]);
  if (!results[0]?.meta?.changes) return json({ error: 'version_conflict', current_version: currentVersion }, 409);
  const row = await env.DB.prepare(`SELECT ${config.fields.join(', ')} FROM ${config.table} WHERE ${config.id} = ? AND organization_id = ? AND project_id = ? LIMIT 1`)
    .bind(id, context.organizationId, projectId).first();
  return json(row);
}

async function remove(request, env, context, config, projectId, resource, id) {
  const current = await env.DB.prepare(`SELECT ${config.id}, version FROM ${config.table} WHERE ${config.id} = ? AND organization_id = ? AND project_id = ? LIMIT 1`)
    .bind(id, context.organizationId, projectId).first();
  if (!current) return json({ error: 'not_found' }, 404);
  const expected = request.headers.get('If-Match-Version');
  if (expected !== null && Number(expected) !== Number(current.version || 1)) return json({ error: 'version_conflict', current_version: Number(current.version || 1) }, 409);
  const dependencies = await dependentCount(env, context, projectId, resource, id);
  if (dependencies > 0) return json({ error: 'resource_has_dependents', dependent_records: dependencies }, 409);
  const mutation = env.DB.prepare(`DELETE FROM ${config.table} WHERE ${config.id} = ? AND organization_id = ? AND project_id = ? AND version = ?`)
    .bind(id, context.organizationId, projectId, Number(current.version || 1));
  const results = await env.DB.batch([mutation, audit(env.DB, context, projectId, config.table.toUpperCase(), id, 'DELETE', { version: current.version }, true)]);
  if (!results[0]?.meta?.changes) return json({ error: 'version_conflict' }, 409);
  return json({ deleted: true, id });
}

async function dependentCount(env, context, projectId, resource, id) {
  const checks = {
    farms: [
      ['farmer_farms','farm_id'],['farm_plots','farm_id'],['crop_cycles','farm_id'],['production_records','farm_id'],
    ],
    'farmer-farms': [],
    'farm-plots': [['crop_cycles','plot_id'],['production_records','plot_id']],
    'crop-cycles': [['production_records','cycle_id']],
    'production-records': [],
  }[resource] || [];
  let total = 0;
  for (const [table, field] of checks) {
    const row = await env.DB.prepare(`SELECT COUNT(*) AS count FROM ${table} WHERE ${field} = ? AND organization_id = ? AND project_id = ?`)
      .bind(id, context.organizationId, projectId).first();
    total += Number(row?.count || 0);
  }
  return total;
}

async function validateResource(env, context, projectId, resource, body, current) {
  const value = (field) => body[field] !== undefined ? body[field] : current?.[field];
  const farmId = value('farm_id');
  const plotId = value('plot_id');
  const farmerId = value('farmer_id');
  if (resource === 'farms') {
    if (!value('farm_name') && !value('local_reference')) return { error: 'farm_name_or_local_reference_required', field: 'farm_name' };
    const area = value('approximate_area_ha');
    if (area != null && (!Number.isFinite(Number(area)) || Number(area) <= 0)) return { error: 'invalid_approximate_area', field: 'approximate_area_ha' };
    const lat = value('latitude'), lon = value('longitude');
    if (lat != null && (!Number.isFinite(Number(lat)) || Math.abs(Number(lat)) > 90)) return { error: 'invalid_latitude', field: 'latitude' };
    if (lon != null && (!Number.isFinite(Number(lon)) || Math.abs(Number(lon)) > 180)) return { error: 'invalid_longitude', field: 'longitude' };
  }
  if (resource === 'farmer-farms' || resource === 'farm-plots' || resource === 'crop-cycles' || resource === 'production-records') {
    const farm = await env.DB.prepare('SELECT farm_id FROM farms WHERE farm_id = ? AND organization_id = ? AND project_id = ? LIMIT 1')
      .bind(farmId, context.organizationId, projectId).first();
    if (!farm) return { error: 'farm_not_found', field: 'farm_id', status: 404 };
  }
  if (resource === 'farmer-farms') {
    if (!RELATIONSHIP_TYPES.has(value('relationship_type'))) return { error: 'invalid_relationship_type', field: 'relationship_type' };
    if (!validPeriod(value('valid_from'), value('valid_to'))) return { error: 'invalid_relationship_period', field: 'valid_to' };
    const farmer = await env.DB.prepare('SELECT farmer_id FROM farmers WHERE farmer_id = ? AND organization_id = ? AND project_id = ? AND deleted_at IS NULL LIMIT 1')
      .bind(farmerId, context.organizationId, projectId).first();
    if (!farmer) return { error: 'farmer_not_found', field: 'farmer_id', status: 404 };
  }
  if (resource === 'farm-plots' || resource === 'crop-cycles' || resource === 'production-records') {
    if (plotId) {
      const plot = await env.DB.prepare('SELECT plot_id FROM plots WHERE plot_id = ? AND organization_id = ? AND project_id = ? LIMIT 1')
        .bind(plotId, context.organizationId, projectId).first();
      if (!plot) return { error: 'plot_not_found', field: 'plot_id', status: 404 };
    }
  }
  if (resource === 'farm-plots') {
    const plot = await env.DB.prepare('SELECT plot_id FROM plots WHERE plot_id = ? AND organization_id = ? AND project_id = ? LIMIT 1')
      .bind(plotId, context.organizationId, projectId).first();
    if (!plot) return { error: 'plot_not_found', field: 'plot_id', status: 404 };
    if (!validPeriod(value('valid_from'), value('valid_to'))) return { error: 'invalid_relationship_period', field: 'valid_to' };
  }
  if (resource === 'crop-cycles') {
    if (!validDate(value('planting_date')) || !validDate(value('expected_harvest_date')) || !validDate(value('actual_harvest_date'))) return { error: 'invalid_crop_cycle_date', field: 'planting_date' };
    if (value('planting_date') && value('expected_harvest_date') && value('expected_harvest_date') < value('planting_date')) return { error: 'invalid_harvest_window', field: 'expected_harvest_date' };
    const status = value('status') || 'PLANNED';
    if (!CYCLE_STATES.has(status)) return { error: 'invalid_crop_cycle_status', field: 'status' };
    if (status === 'HARVESTED' && !value('actual_harvest_date')) return { error: 'actual_harvest_date_required', field: 'actual_harvest_date' };
    if (plotId) {
      const link = await env.DB.prepare('SELECT farm_plot_id FROM farm_plots WHERE farm_id = ? AND plot_id = ? AND organization_id = ? AND project_id = ? AND valid_to IS NULL LIMIT 1')
        .bind(farmId, plotId, context.organizationId, projectId).first();
      if (!link) return { error: 'plot_not_linked_to_farm', field: 'plot_id' };
    }
  }
  if (resource === 'production-records') {
    if (!validDate(value('period_start')) || !validDate(value('period_end'))) return { error: 'invalid_reporting_period', field: 'period_start' };
    if (!PRODUCTION_TYPES.has(value('record_type'))) return { error: 'invalid_production_record_type', field: 'record_type' };
    if (!Number.isFinite(Number(value('quantity'))) || Number(value('quantity')) < 0) return { error: 'invalid_quantity', field: 'quantity' };
    if (!value('unit')) return { error: 'unit_required', field: 'unit' };
    if (value('period_start') && value('period_end') && value('period_end') < value('period_start')) return { error: 'invalid_reporting_period', field: 'period_end' };
    if (plotId) {
      const link = await env.DB.prepare('SELECT farm_plot_id FROM farm_plots WHERE farm_id = ? AND plot_id = ? AND organization_id = ? AND project_id = ? AND valid_to IS NULL LIMIT 1')
        .bind(farmId, plotId, context.organizationId, projectId).first();
      if (!link) return { error: 'plot_not_linked_to_farm', field: 'plot_id' };
    }
    if (value('cycle_id')) {
      const cycle = await env.DB.prepare('SELECT cycle_id, farm_id, plot_id FROM crop_cycles WHERE cycle_id = ? AND organization_id = ? AND project_id = ? LIMIT 1')
        .bind(value('cycle_id'), context.organizationId, projectId).first();
      if (!cycle || cycle.farm_id !== farmId || (plotId && cycle.plot_id && cycle.plot_id !== plotId)) return { error: 'crop_cycle_not_in_farm', field: 'cycle_id', status: 404 };
    }
  }
  return null;
}

function validDate(value) {
  if (value == null || value === '') return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return false;
  const [year, month, day] = String(value).split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
function validPeriod(from, to) { return validDate(from) && validDate(to) && (!from || !to || to >= from); }
function audit(db, context, projectId, entityType, entityId, action, detail = {}, onlyIfChanged = false) {
  const sql = onlyIfChanged
    ? 'INSERT INTO audit_log (entity_type, entity_id, action, actor_id, organization_id, project_id, device_id, detail_json) SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE changes() = 1'
    : 'INSERT INTO audit_log (entity_type, entity_id, action, actor_id, organization_id, project_id, device_id, detail_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
  return db.prepare(sql).bind(entityType, entityId, action, context.userId, context.organizationId, projectId, context.deviceId || null, JSON.stringify(detail));
}
async function parseJson(request) {
  try { const value = await request.json(); if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, response: json({ error: 'invalid_payload' }, 400) }; return { ok: true, value }; }
  catch { return { ok: false, response: json({ error: 'invalid_json' }, 400) }; }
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

export async function validateFarmSyncResource(env, context, projectId, entityType, payload, existing = null) {
  const resource = { FARM:'farms', FARMER_FARM:'farmer-farms', FARM_PLOT:'farm-plots', CROP_CYCLE:'crop-cycles', PRODUCTION_RECORD:'production-records' }[entityType];
  if (!resource) return { error:'unsupported_farm_entity' };
  const validation = await validateResource(env, context, projectId, resource, payload, existing);
  if (validation) return validation;
  if (entityType === 'FARM_PLOT' && (payload.valid_to ?? null) === null) {
    const active = await env.DB.prepare('SELECT farm_plot_id FROM farm_plots WHERE plot_id = ? AND organization_id = ? AND project_id = ? AND valid_to IS NULL LIMIT 1')
      .bind(payload.plot_id, context.organizationId, projectId).first();
    if (active && active.farm_plot_id !== payload.farm_plot_id) return { error: 'plot_already_linked_to_farm', field: 'plot_id', status: 409 };
  }
  return null;
}
