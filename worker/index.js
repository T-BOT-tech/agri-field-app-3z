// worker/index.js — Cloudflare Worker backend
// Bindings: DB, MODELS, JWT_SECRET. Optional: JWT_ISSUER, JWT_AUDIENCE.

import {
  EUDR_POLYGON_THRESHOLD_HA,
  idFieldForEntity,
  sha256Hex,
  surveyMerklePayload,
  tableForEntity,
} from '@agri-field/shared';
import { authenticateRequest, requireProjectAccess, authError } from './auth.js';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Entity-Type, X-Project-ID, Idempotency-Key',
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

    const auth = await authenticateRequest(request, env);
    if (!auth.ok) return withCors(auth.response);
    const context = auth.context;

    if (url.pathname === '/api/sync/ingest' && request.method === 'POST') {
      return handleSyncIngest(request, env, context);
    }
    if (url.pathname === '/api/schemas/latest' && request.method === 'GET') {
      return handleSchemasLatest(url, env, context);
    }
    if (url.pathname === '/api/v1/templates' && request.method === 'GET') {
      return handleTemplates(env, context);
    }
    if (url.pathname.startsWith('/models/') && url.pathname.endsWith('.onnx')) {
      return handleModelDownload(url, env);
    }
    return new Response('Not found', { status: 404, headers: corsHeaders });
  },
};

async function handleSyncIngest(request, env, context) {
  const entityType = request.headers.get('X-Entity-Type');
  const table = tableForEntity(entityType);
  const idField = idFieldForEntity(entityType);
  if (!table || !idField) return json({ status: 'REJECTED', reason: 'unknown_entity_type' }, 400);

  let payload;
  try { payload = await request.json(); } catch { return json({ status: 'REJECTED', reason: 'invalid_json' }, 400); }

  const projectId = request.headers.get('X-Project-ID') || payload.project_id;
  const access = await requireProjectAccess(context, projectId, env, 'write');
  if (!access.ok) return withCors(access.response);

  // The tenant is derived from the authenticated user, never trusted from payload.
  payload.organization_id = context.organizationId;
  payload.project_id = projectId;
  payload.updated_by = context.userId;

  if (entityType === 'SURVEY') {
    const expectedHash = await sha256Hex(surveyMerklePayload(payload));
    if (expectedHash !== payload.merkle_proof_hash) return json({ status: 'REJECTED', reason: 'tampered_data' }, 422);
  }

  if (entityType === 'PLOT') {
    try {
      const geojson = JSON.parse(payload.geojson_data);
      if (geojson.type === 'Polygon' && Number(payload.area_hectares || 0) < EUDR_POLYGON_THRESHOLD_HA) {
        payload.eudr_deforestation_risk = 'WARNING';
      }
    } catch {
      return json({ status: 'REJECTED', reason: 'invalid_geojson' }, 422);
    }
  }

  const entityId = payload[idField];
  if (!entityId) return json({ status: 'REJECTED', reason: 'missing_entity_id' }, 400);

  try {
    const existing = await env.DB.prepare(
      `SELECT organization_id, project_id, updated_at, version FROM ${table} WHERE ${idField} = ? LIMIT 1`
    ).bind(entityId).first();

    if (existing && (existing.organization_id !== context.organizationId || existing.project_id !== projectId)) {
      return json({ status: 'REJECTED', reason: 'tenant_boundary_violation' }, 403);
    }

    if (!existing || new Date(payload.updated_at || 0) >= new Date(existing.updated_at || 0)) {
      await upsert(env.DB, table, idField, payload);
      return json({ status: 'SUCCESS', version: Number(payload.version || existing?.version || 1) });
    }

    return json({ status: 'CONFLICT', reason: 'stale_version', server_version: existing.version }, 409);
  } catch (err) {
    return json({ status: 'ERROR', reason: String(err.message || err) }, 500);
  }
}

async function handleSchemasLatest(url, env, context) {
  const schemaId = url.searchParams.get('schema_id');
  const projectId = url.searchParams.get('project_id');
  if (projectId) {
    const access = await requireProjectAccess(context, projectId, env, 'read');
    if (!access.ok) return withCors(access.response);
  }
  const row = await env.DB.prepare(`
    SELECT * FROM survey_schemas
    WHERE schema_id = ? AND organization_id = ?
      AND (? IS NULL OR project_id = ?)
    ORDER BY version DESC LIMIT 1
  `).bind(schemaId, context.organizationId, projectId, projectId).first();
  if (!row) return json({ error: 'not_found' }, 404);
  return json(row);
}

export async function handleTemplates(env, context) {
  try {
    const { results } = await env.DB.prepare(`
      SELECT schema_id AS template_id, title AS name, schema_json AS manifest,
             version, created_at, updated_at
      FROM survey_schemas
      WHERE is_active = 1 AND organization_id = ?
      ORDER BY version DESC, created_at DESC
    `).bind(context.organizationId).all();
    return json(results || []);
  } catch (err) {
    const fallback = await env.DB.prepare(`
      SELECT * FROM marketplace_templates WHERE organization_id = ?
    `).bind(context.organizationId).all();
    return json(fallback.results || []);
  }
}

async function handleModelDownload(url, env) {
  const key = url.pathname.replace(/^\/models\//, '');
  const object = await env.MODELS.get(key);
  if (!object) return new Response('Not found', { status: 404, headers: corsHeaders });
  return new Response(object.body, { headers: { 'Content-Type': 'application/octet-stream', ...corsHeaders } });
}

async function upsert(db, table, idField, payload) {
  const allowed = {
    FARMER: ['farmer_id', 'name', 'phone', 'organization_id', 'project_id', 'created_by', 'updated_by', 'device_id', 'version', 'updated_at'],
    PLOT: ['plot_id', 'farmer_id', 'geojson_data', 'area_hectares', 'eudr_deforestation_risk', 'organization_id', 'project_id', 'created_by', 'updated_by', 'device_id', 'version', 'updated_at'],
    SURVEY: ['survey_id', 'farmer_id', 'plot_id', 'schema_id', 'answers_json', 'merkle_proof_hash', 'organization_id', 'project_id', 'created_by', 'updated_by', 'device_id', 'version', 'updated_at'],
  };
  const entity = Object.keys(allowed).find(k => idField === idFieldForEntity(k));
  const columns = (allowed[entity] || []).filter(c => Object.prototype.hasOwnProperty.call(payload, c));
  if (!columns.includes(idField)) throw new Error('missing_allowed_id');
  const placeholders = columns.map(() => '?').join(', ');
  const updates = columns.filter(c => c !== idField).map(c => `${c} = excluded.${c}`).join(', ');
  const stmt = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders}) ON CONFLICT(${idField}) DO UPDATE SET ${updates}`;
  await db.prepare(stmt).bind(...columns.map(c => payload[c])).run();
}

function withCors(response) {
  const headers = new Headers(response.headers);
  Object.entries(corsHeaders).forEach(([k, v]) => headers.set(k, v));
  return new Response(response.body, { status: response.status, headers });
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...corsHeaders } });
}
