import { requireProjectAccess } from './auth.js';

const EVIDENCE_TYPES = new Set(['PHOTO', 'VIDEO', 'DOCUMENT', 'GPS', 'SIGNATURE', 'OTHER']);
const CONFLICT_STATUSES = new Set(['OPEN', 'ACCEPTED', 'REJECTED', 'MERGED']);

export async function handleEvidenceConflictApi(request, env, context, url) {
  if (url.pathname.startsWith('/api/v1/evidence')) return handleEvidence(request, env, context, url);
  if (url.pathname.startsWith('/api/v1/conflicts')) return handleConflicts(request, env, context, url);
  if (url.pathname.startsWith('/api/v1/audit')) return handleAudit(request, env, context, url);
  return null;
}

async function handleEvidence(request, env, context, url) {
  const match = url.pathname.match(/^\/api\/v1\/evidence(?:\/([^/]+))?$/);
  if (!match) return json({ error: 'not_found' }, 404);
  const id = match[1];
  const projectId = url.searchParams.get('project_id') || request.headers.get('X-Project-ID');
  if (!projectId) return json({ error: 'project_id_required' }, 400);
  const access = await requireProjectAccess(context, projectId, env, request.method === 'GET' ? 'read' : 'write');
  if (!access.ok) return withCors(access.response);

  if (request.method === 'GET') {
    if (id) {
      const row = await env.DB.prepare(`SELECT * FROM evidence WHERE evidence_id = ? AND organization_id = ? AND project_id = ? LIMIT 1`).bind(id, context.organizationId, projectId).first();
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
    for (const field of ['entity_type','entity_id','evidence_type','storage_key','content_hash']) {
      if (body[field] === undefined || body[field] === null || body[field] === '') return json({ error: 'missing_field', field }, 400);
    }
    if (!EVIDENCE_TYPES.has(String(body.evidence_type))) return json({ error: 'invalid_evidence_type' }, 400);
    const evidenceId = String(body.evidence_id || crypto.randomUUID());
    const now = new Date().toISOString();
    const values = [evidenceId, context.organizationId, projectId, String(body.entity_type), String(body.entity_id), String(body.evidence_type), String(body.storage_key), String(body.content_hash), body.captured_at || null, context.userId, body.device_id || null, body.latitude ?? null, body.longitude ?? null, body.accuracy_meters ?? null, JSON.stringify(body.metadata || {}), 'PENDING', now, now];
    try {
      await env.DB.prepare(`INSERT INTO evidence (evidence_id, organization_id, project_id, entity_type, entity_id, evidence_type, storage_key, content_hash, captured_at, captured_by, device_id, latitude, longitude, accuracy_meters, metadata_json, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(...values).run();
    } catch (err) {
      if (/unique|constraint/i.test(String(err?.message || err))) return json({ error: 'conflict', detail: 'evidence_already_exists' }, 409);
      return json({ error: 'create_failed' }, 500);
    }
    await audit(env, context, projectId, evidenceId, 'CREATE', { entity_type: body.entity_type, entity_id: body.entity_id });
    const row = await env.DB.prepare(`SELECT * FROM evidence WHERE evidence_id = ?`).bind(evidenceId).first();
    return json(row, 201);
  }

  if (request.method === 'PUT' && id) {
    if (context.role !== 'OWNER' && context.role !== 'ADMIN' && context.role !== 'MANAGER' && context.role !== 'REVIEWER') return json({ error: 'forbidden' }, 403);
    const parsed = await parseJson(request); if (!parsed.ok) return parsed.response;
    const status = parsed.value.status;
    if (!CONFLICT_STATUSES.has(status) && !['PENDING','VERIFIED','REJECTED'].includes(status)) return json({ error: 'invalid_status' }, 400);
    const current = await env.DB.prepare(`SELECT evidence_id, status FROM evidence WHERE evidence_id = ? AND organization_id = ? AND project_id = ? LIMIT 1`).bind(id, context.organizationId, projectId).first();
    if (!current) return json({ error: 'not_found' }, 404);
    await env.DB.prepare(`UPDATE evidence SET status = ?, updated_at = ? WHERE evidence_id = ? AND organization_id = ? AND project_id = ?`).bind(status, new Date().toISOString(), id, context.organizationId, projectId).run();
    await audit(env, context, projectId, id, 'STATUS_UPDATE', { from: current.status, to: status });
    return json({ evidence_id: id, status });
  }
  return json({ error: 'method_not_allowed' }, 405);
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
    const status = parsed.value.resolution_status;
    if (!['ACCEPTED','REJECTED','MERGED'].includes(status)) return json({ error: 'invalid_resolution' }, 400);
    const current = await env.DB.prepare(`SELECT * FROM conflicts WHERE conflict_id = ? AND organization_id = ? AND project_id = ? LIMIT 1`).bind(id, context.organizationId, projectId).first();
    if (!current) return json({ error: 'not_found' }, 404);
    if (current.resolution_status !== 'OPEN') return json({ error: 'already_resolved', resolution_status: current.resolution_status }, 409);
    const now = new Date().toISOString();
    await env.DB.prepare(`UPDATE conflicts SET resolution_status = ?, resolved_by = ?, resolved_at = ? WHERE conflict_id = ? AND organization_id = ? AND project_id = ? AND resolution_status = 'OPEN'`).bind(status, context.userId, now, id, context.organizationId, projectId).run();
    await audit(env, context, projectId, id, 'CONFLICT_RESOLVED', { resolution_status: status, entity_type: current.entity_type, entity_id: current.entity_id });
    return json({ conflict_id: id, resolution_status: status, resolved_by: context.userId, resolved_at: now });
  }
  return json({ error: 'method_not_allowed' }, 405);
}

async function handleAudit(request, env, context, url) {
  if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);
  const projectId = url.searchParams.get('project_id') || request.headers.get('X-Project-ID');
  if (!projectId) return json({ error: 'project_id_required' }, 400);
  const access = await requireProjectAccess(context, projectId, env, 'read');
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

async function audit(env, context, projectId, entityId, action, detail) {
  await env.DB.prepare(`INSERT INTO audit_log (entity_type, entity_id, action, actor_id, organization_id, project_id, device_id, detail_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).bind('EVIDENCE', entityId, action, context.userId, context.organizationId, projectId, null, JSON.stringify(detail || {})).run();
}

async function parseJson(request) {
  try { const value = await request.json(); if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, response: json({ error: 'invalid_payload' }, 400) }; return { ok: true, value }; }
  catch { return { ok: false, response: json({ error: 'invalid_json' }, 400) }; }
}
function withCors(response) { const headers = new Headers(response.headers); headers.set('Access-Control-Allow-Origin', '*'); headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS'); headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Project-ID, X-Device-ID'); return new Response(response.body, { status: response.status, headers }); }
function json(body, status = 200) { return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } }); }
