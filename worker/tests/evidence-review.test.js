import { describe, expect, it } from 'vitest';
import { handleEvidenceConflictApi } from '../evidence-api.js';

function url(path) {
  return new URL(`https://worker.test${path}`);
}

function request(method, target, body) {
  return new Request(target, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function mockEnv({ memberRole = 'REVIEWER', evidenceStatus = 'PENDING', conflictStatus = 'OPEN' } = {}) {
  const writes = [];
  const env = {
    DB: {
      prepare(sql) {
        return {
          bind(...args) {
            return {
              sql,
              args,
              async first() {
                if (sql.includes('FROM projects')) return { id: args[0], organization_id: 'org-1', status: 'ACTIVE' };
                if (sql.includes('FROM project_members')) return { role: memberRole, status: 'ACTIVE' };
                if (sql.includes('FROM evidence')) return { evidence_id: 'ev-1', organization_id: 'org-1', project_id: 'project-1', status: evidenceStatus, uploaded_at: '2026-12-01T00:00:00.000Z' };
                if (sql.includes('FROM conflicts')) return { conflict_id: 'conflict-1', organization_id: 'org-1', project_id: 'project-1', resolution_status: conflictStatus, entity_type: 'PLOT', entity_id: 'plot-1' };
                return null;
              },
              async all() { return { results: [] }; },
              async run() { writes.push({ sql, args }); return { meta: { changes: 1 } }; },
            };
          },
        };
      },
      async batch(statements) {
        for (const statement of statements) writes.push({ sql: statement.sql, args: statement.args });
        return statements.map(() => ({ meta: { changes: 1 } }));
      },
    },
    EVIDENCE: { async put() { return { etag: 'etag-1' }; }, async get() { return null; } },
    _writes: writes,
  };
  return env;
}

const baseContext = { userId: 'user-1', organizationId: 'org-1', role: 'REVIEWER' };


describe('evidence review authorization', () => {
  it('blocks a field agent from changing evidence review status', async () => {
    const context = { ...baseContext, role: 'FIELD_AGENT' };
    const target = url('/api/v1/evidence/ev-1?project_id=project-1');
    const response = await handleEvidenceConflictApi(
      request('PUT', target, { status: 'VERIFIED' }),
      mockEnv({ memberRole: 'FIELD_AGENT' }),
      context,
      target,
    );

    expect(response.status).toBe(403);
  });

  it('uses project membership role rather than the account-level role for review access', async () => {
    const context = { ...baseContext, role: 'FIELD_AGENT' };
    const target = url('/api/v1/evidence/ev-1?project_id=project-1');
    const env = mockEnv({ memberRole: 'REVIEWER' });
    const response = await handleEvidenceConflictApi(
      request('PUT', target, { status: 'VERIFIED' }),
      env,
      context,
      target,
    );

    expect(response.status).toBe(200);
  });

  it('does not let an account-level reviewer role override field-agent project membership', async () => {
    const context = { ...baseContext, role: 'REVIEWER' };
    const target = url('/api/v1/evidence/ev-1?project_id=project-1');
    const response = await handleEvidenceConflictApi(
      request('PUT', target, { status: 'VERIFIED' }),
      mockEnv({ memberRole: 'FIELD_AGENT' }),
      context,
      target,
    );

    expect(response.status).toBe(403);
  });

  it('allows a reviewer to verify pending evidence and records an audit write', async () => {
    const target = url('/api/v1/evidence/ev-1?project_id=project-1');
    const env = mockEnv();
    const response = await handleEvidenceConflictApi(
      request('PUT', target, { status: 'VERIFIED' }),
      env,
      baseContext,
      target,
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ evidence_id: 'ev-1', status: 'VERIFIED' });
    expect(env._writes.some(({ sql }) => sql.includes('UPDATE evidence SET status'))).toBe(true);
    expect(env._writes.some(({ sql }) => sql.includes('INSERT INTO audit_log'))).toBe(true);
  });
});

describe('conflict resolution authorization', () => {
  it('blocks a viewer from resolving an open conflict', async () => {
    const context = { ...baseContext, role: 'VIEWER' };
    const target = url('/api/v1/conflicts/conflict-1?project_id=project-1');
    const response = await handleEvidenceConflictApi(
      request('PUT', target, { resolution_status: 'ACCEPTED' }),
      mockEnv({ memberRole: 'VIEWER' }),
      context,
      target,
    );

    expect(response.status).toBe(403);
  });

  it('allows a reviewer to resolve an open conflict once', async () => {
    const target = url('/api/v1/conflicts/conflict-1?project_id=project-1');
    const env = mockEnv({ conflictStatus: 'OPEN' });
    const response = await handleEvidenceConflictApi(
      request('PUT', target, { resolution_status: 'ACCEPTED' }),
      env,
      baseContext,
      target,
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.conflict_id).toBe('conflict-1');
    expect(body.resolution_status).toBe('ACCEPTED');
    expect(body.resolved_by).toBe('user-1');
    expect(env._writes.some(({ sql }) => sql.includes("resolution_status = 'OPEN'"))).toBe(true);
    expect(env._writes.some(({ sql }) => sql.includes('INSERT INTO audit_log'))).toBe(true);
  });

  it('rejects a second resolution of an already resolved conflict', async () => {
    const target = url('/api/v1/conflicts/conflict-1?project_id=project-1');
    const env = mockEnv({ conflictStatus: 'ACCEPTED' });
    const response = await handleEvidenceConflictApi(
      request('PUT', target, { resolution_status: 'REJECTED' }),
      env,
      baseContext,
      target,
    );

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'already_resolved', resolution_status: 'ACCEPTED' });
    expect(env._writes).toHaveLength(0);
  });
});
