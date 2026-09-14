import { describe, expect, it } from 'vitest';
import { handleEvidenceConflictApi } from '../evidence-api.js';

function url(path) { return new URL(`https://worker.test${path}`); }
function request(method, target, body) {
  return new Request(target, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
function mockEnv({ memberRole = 'REVIEWER', evidenceStatus = 'PENDING', conflictStatus = 'OPEN' } = {}) {
  const writes = [];
  return {
    DB: { prepare(sql) { return { bind(...args) { return {
      async first() {
        if (sql.includes('FROM projects')) return { id: args[0], organization_id: 'org-1', status: 'ACTIVE' };
        if (sql.includes('FROM project_members')) return { role: memberRole, status: 'ACTIVE' };
        if (sql.includes('FROM evidence')) return { evidence_id: 'ev-1', organization_id: 'org-1', project_id: 'project-1', status: evidenceStatus };
        if (sql.includes('FROM conflicts')) return { conflict_id: 'conflict-1', organization_id: 'org-1', project_id: 'project-1', resolution_status: conflictStatus, entity_type: 'PLOT', entity_id: 'plot-1' };
        return null;
      },
      async all() { return { results: [] }; },
      async run() { writes.push({ sql, args }); return { meta: { changes: 1 } }; },
    }; }; } },
    EVIDENCE: { async put() { return { etag: 'etag-1' }; }, async get() { return null; } },
    _writes: writes,
  };
}
const reviewer = { userId: 'user-1', organizationId: 'org-1', role: 'REVIEWER' };

describe('evidence review authorization', () => {
  it('blocks field agents from changing review status', async () => {
    const target = url('/api/v1/evidence/ev-1?project_id=project-1');
    const response = await handleEvidenceConflictApi(request('PUT', target, { status: 'VERIFIED' }), mockEnv({ memberRole: 'FIELD_AGENT' }), { ...reviewer, role: 'FIELD_AGENT' }, target);
    expect(response.status).toBe(403);
  });
  it('allows reviewers to verify pending evidence and audits the decision', async () => {
    const target = url('/api/v1/evidence/ev-1?project_id=project-1');
    const env = mockEnv();
    const response = await handleEvidenceConflictApi(request('PUT', target, { status: 'VERIFIED' }), env, reviewer, target);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ evidence_id: 'ev-1', status: 'VERIFIED' });
    expect(env._writes.some(({ sql }) => sql.includes('UPDATE evidence SET status'))).toBe(true);
    expect(env._writes.some(({ sql }) => sql.includes('INSERT INTO audit_log'))).toBe(true);
  });
});

describe('conflict resolution authorization', () => {
  it('blocks viewers from resolving conflicts', async () => {
    const target = url('/api/v1/conflicts/conflict-1?project_id=project-1');
    const response = await handleEvidenceConflictApi(request('PUT', target, { resolution_status: 'ACCEPTED' }), mockEnv({ memberRole: 'VIEWER' }), { ...reviewer, role: 'VIEWER' }, target);
    expect(response.status).toBe(403);
  });
  it('allows reviewers to resolve an open conflict and audits it', async () => {
    const target = url('/api/v1/conflicts/conflict-1?project_id=project-1');
    const env = mockEnv();
    const response = await handleEvidenceConflictApi(request('PUT', target, { resolution_status: 'ACCEPTED' }), env, reviewer, target);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ conflict_id: 'conflict-1', resolution_status: 'ACCEPTED', resolved_by: 'user-1' });
    expect(env._writes.some(({ sql }) => sql.includes("resolution_status = 'OPEN'"))).toBe(true);
    expect(env._writes.some(({ sql }) => sql.includes('INSERT INTO audit_log'))).toBe(true);
  });
  it('rejects a second resolution without writing', async () => {
    const target = url('/api/v1/conflicts/conflict-1?project_id=project-1');
    const env = mockEnv({ conflictStatus: 'ACCEPTED' });
    const response = await handleEvidenceConflictApi(request('PUT', target, { resolution_status: 'REJECTED' }), env, reviewer, target);
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'already_resolved', resolution_status: 'ACCEPTED' });
    expect(env._writes).toHaveLength(0);
  });
});
