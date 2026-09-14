import { describe, expect, it } from 'vitest';
import { handleEvidenceConflictApi } from '../evidence-api.js';

const target = (path) => new URL(`https://worker.test${path}`);
const req = (method, url, body) => new Request(url, { method, headers: body === undefined ? {} : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });

function env({ memberRole = 'REVIEWER', evidenceStatus = 'PENDING', conflictStatus = 'OPEN' } = {}) {
  const writes = [];
  return { DB: { prepare(sql) { return { bind(...args) { return { async first() { if (sql.includes('FROM projects')) return { id: args[0], organization_id: 'org-1', status: 'ACTIVE' }; if (sql.includes('FROM project_members')) return { role: memberRole, status: 'ACTIVE' }; if (sql.includes('FROM evidence')) return { evidence_id: 'ev-1', organization_id: 'org-1', project_id: 'project-1', status: evidenceStatus }; if (sql.includes('FROM conflicts')) return { conflict_id: 'conflict-1', organization_id: 'org-1', project_id: 'project-1', resolution_status: conflictStatus, entity_type: 'PLOT', entity_id: 'plot-1' }; return null; }, async all() { return { results: [] }; }, async run() { writes.push(sql); return { meta: { changes: 1 } }; } }; }; } }, EVIDENCE: { async put() { return { etag: 'etag-1' }; }, async get() { return null; } }, _writes: writes };
}
const reviewer = { userId: 'user-1', organizationId: 'org-1', role: 'REVIEWER' };

describe('evidence review authorization', () => {
  it('blocks field agents from changing review status', async () => {
    const u = target('/api/v1/evidence/ev-1?project_id=project-1');
    const r = await handleEvidenceConflictApi(req('PUT', u, { status: 'VERIFIED' }), env({ memberRole: 'FIELD_AGENT' }), { ...reviewer, role: 'FIELD_AGENT' }, u);
    expect(r.status).toBe(403);
  });
  it('allows reviewers to verify pending evidence and audits the decision', async () => {
    const u = target('/api/v1/evidence/ev-1?project_id=project-1'); const e = env();
    const r = await handleEvidenceConflictApi(req('PUT', u, { status: 'VERIFIED' }), e, reviewer, u);
    expect(r.status).toBe(200); expect(await r.json()).toEqual({ evidence_id: 'ev-1', status: 'VERIFIED' });
    expect(e._writes.some((sql) => sql.includes('UPDATE evidence SET status'))).toBe(true);
    expect(e._writes.some((sql) => sql.includes('INSERT INTO audit_log'))).toBe(true);
  });
});

describe('conflict resolution authorization', () => {
  it('blocks viewers from resolving conflicts', async () => {
    const u = target('/api/v1/conflicts/conflict-1?project_id=project-1');
    const r = await handleEvidenceConflictApi(req('PUT', u, { resolution_status: 'ACCEPTED' }), env({ memberRole: 'VIEWER' }), { ...reviewer, role: 'VIEWER' }, u);
    expect(r.status).toBe(403);
  });
  it('allows reviewers to resolve an open conflict and audits it', async () => {
    const u = target('/api/v1/conflicts/conflict-1?project_id=project-1'); const e = env();
    const r = await handleEvidenceConflictApi(req('PUT', u, { resolution_status: 'ACCEPTED' }), e, reviewer, u);
    expect(r.status).toBe(200); expect(await r.json()).toMatchObject({ conflict_id: 'conflict-1', resolution_status: 'ACCEPTED', resolved_by: 'user-1' });
    expect(e._writes.some((sql) => sql.includes("resolution_status = 'OPEN'"))).toBe(true);
    expect(e._writes.some((sql) => sql.includes('INSERT INTO audit_log'))).toBe(true);
  });
  it('rejects a second resolution without writing', async () => {
    const u = target('/api/v1/conflicts/conflict-1?project_id=project-1'); const e = env({ conflictStatus: 'ACCEPTED' });
    const r = await handleEvidenceConflictApi(req('PUT', u, { resolution_status: 'REJECTED' }), e, reviewer, u);
    expect(r.status).toBe(409); expect(await r.json()).toEqual({ error: 'already_resolved', resolution_status: 'ACCEPTED' }); expect(e._writes).toHaveLength(0);
  });
});
