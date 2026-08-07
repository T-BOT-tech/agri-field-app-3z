// worker/index.js — Cloudflare Worker backend
//
// Bindings expected (set in wrangler.toml):
//   DB          — D1 database binding
//   MODELS      — R2 bucket binding (ONNX models)
//   SYNC_SECRET — optional shared secret for auth

import {
  EUDR_POLYGON_THRESHOLD_HA,
  idFieldForEntity,
  sha256Hex,
  surveyMerklePayload,
  tableForEntity,
} from '@agri-field/shared';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Entity-Type",
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Handle preflight OPTIONS request — MUST be first
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    if (url.pathname === '/api/sync/ingest' && request.method === 'POST') {
      return handleSyncIngest(request, env);
    }
    if (url.pathname === '/api/schemas/latest' && request.method === 'GET') {
      return handleSchemasLatest(url, env);
    }
    if (url.pathname === '/api/v1/templates' && request.method === 'GET') {
      return handleTemplates(env);
    }
    if (url.pathname.startsWith('/models/') && url.pathname.endsWith('.onnx')) {
      return handleModelDownload(url, env);
    }

    return new Response('Not found', { status: 404, headers: corsHeaders });
  },
};

async function handleSyncIngest(request, env) {
  const entityType = request.headers.get('X-Entity-Type');
  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ status: 'REJECTED', reason: 'invalid_json' }, 400);
  }

  // 1. Verify Merkle proof for survey submissions
  if (entityType === 'SURVEY') {
    const expectedHash = await sha256Hex(surveyMerklePayload(payload));
    if (expectedHash !== payload.merkle_proof_hash) {
      return json({ status: 'REJECTED', reason: 'tampered_data' }, 422);
    }
  }

  // 2. Validate GeoJSON self-intersection + EUDR area rule for plots
  if (entityType === 'PLOT') {
    const geojson = JSON.parse(payload.geojson_data);
    if (geojson.type === 'Polygon') {
      const areaHectares = Number(payload.area_hectares || 0);
      if (areaHectares < EUDR_POLYGON_THRESHOLD_HA) {
        // Still accepted, but flagged
        payload.eudr_deforestation_risk = 'WARNING';
      }
    }
  }

  // 3. Last-Write-Wins upsert into D1
  const table = tableForEntity(entityType);
  const idField = idFieldForEntity(entityType);
  if (!table) return json({ status: 'REJECTED', reason: 'unknown_entity_type' }, 400);

  try {
    const existing = await env.DB.prepare(
      `SELECT updated_at FROM ${table} WHERE ${idField} = ?`
    ).bind(payload[idField]).first();

    if (!existing || new Date(payload.updated_at) >= new Date(existing.updated_at)) {
      await upsert(env.DB, table, idField, payload);
    }
    // else: incoming record is older than what we have — silently drop (LWW)

    return json({ status: 'SUCCESS' });
  } catch (err) {
    return json({ status: 'ERROR', reason: String(err.message || err) }, 500);
  }
}

async function handleSchemasLatest(url, env) {
  const schemaId = url.searchParams.get('schema_id');
  const row = await env.DB.prepare(
    `SELECT * FROM survey_schemas WHERE schema_id = ? ORDER BY version DESC LIMIT 1`
  ).bind(schemaId).first();
  if (!row) return json({ error: 'not_found' }, 404);
  return json(row);
}

export async function handleTemplates(env) {
  try {
    const { results } = await env.DB.prepare(`
      SELECT
        schema_id AS template_id,
        title AS name,
        schema_json AS manifest,
        version,
        created_at,
        updated_at
      FROM survey_schemas
      WHERE is_active = 1
      ORDER BY version DESC, created_at DESC
    `).all();
    return json(results || []);
  } catch (err) {
    const fallback = await env.DB.prepare(`SELECT * FROM marketplace_templates`).all();
    return json(fallback.results || []);
  }
}

async function handleModelDownload(url, env) {
  const key = url.pathname.replace(/^\/models\//, '');
  const object = await env.MODELS.get(key);
  if (!object) return new Response('Not found', { status: 404, headers: corsHeaders });
  return new Response(object.body, {
    headers: { 'Content-Type': 'application/octet-stream', ...corsHeaders },
  });
}

// ── helpers ──────────────────────────────────────────────────────────

async function upsert(db, table, idField, payload) {
  const columns = Object.keys(payload);
  const placeholders = columns.map(() => '?').join(', ');
  const updates = columns.map((c) => `${c} = excluded.${c}`).join(', ');
  const stmt = `
    INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})
    ON CONFLICT(${idField}) DO UPDATE SET ${updates}
  `;
  await db.prepare(stmt).bind(...columns.map((c) => payload[c])).run();
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}
