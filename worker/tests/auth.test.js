import { describe, expect, it } from 'vitest';
import { requireProjectAccess } from '../auth.js';

function dbFor({ project, member } = {}) {
  return {
    prepare(sql) {
      return {
        bind() {
          return { first: async () => sql.includes('FROM projects') ? project : member };
        },
      };
    },
  };
}

function envFor(options) {
  return { DB: dbFor(options) };
}

describe('tenant authorization', () => {
  const context = { userId: 'user-a', organizationId: 'org-a', role: 'FIELD_AGENT' };

  it('allows a member to read an active project in the same organization', async () => {
    const result = await requireProjectAccess(
      context,
      'project-a',
      envFor({ project: { id: 'project-a', organization_id: 'org-a', status: 'ACTIVE' }, member: { role: 'FIELD_AGENT', status: 'ACTIVE' } }),
      'read',
    );
    expect(result.ok).toBe(true);
  });

  it('rejects a project belonging to another organization', async () => {
    const result = await requireProjectAccess(
      context,
      'project-b',
      envFor({ project: { id: 'project-b', organization_id: 'org-b', status: 'ACTIVE' }, member: { role: 'FIELD_AGENT', status: 'ACTIVE' } }),
      'read',
    );
    expect(result.ok).toBe(false);
    expect(result.response.status).toBe(404);
  });

  it('rejects a field agent attempting management access', async () => {
    const result = await requireProjectAccess(
      context,
      'project-a',
      envFor({ project: { id: 'project-a', organization_id: 'org-a', status: 'ACTIVE' }, member: { role: 'FIELD_AGENT', status: 'ACTIVE' } }),
      'manage',
    );
    expect(result.ok).toBe(false);
    expect(result.response.status).toBe(403);
  });
});


describe('organization role boundary', () => {
  it.each(['OWNER', 'ADMIN'])('%s can access projects only inside its own organization', async role => {
    const sameOrg = await requireProjectAccess(
      { userId: 'user-a', organizationId: 'org-a', role },
      'project-a',
      envFor({ project: { id: 'project-a', organization_id: 'org-a', status: 'ACTIVE' }, member: null }),
      'manage',
    );
    expect(sameOrg.ok).toBe(true);

    const otherOrg = await requireProjectAccess(
      { userId: 'user-a', organizationId: 'org-a', role },
      'project-b',
      envFor({ project: { id: 'project-b', organization_id: 'org-b', status: 'ACTIVE' }, member: null }),
      'read',
    );
    expect(otherOrg.ok).toBe(false);
    expect(otherOrg.response.status).toBe(404);
  });
});

describe('project role permissions', () => {
  const project = { id: 'project-a', organization_id: 'org-a', status: 'ACTIVE' };

  it('allows reviewers to review but not write operational data', async () => {
    const context = { userId: 'user-a', organizationId: 'org-a', role: 'FIELD_AGENT' };
    const env = envFor({ project, member: { role: 'REVIEWER', status: 'ACTIVE' } });
    expect((await requireProjectAccess(context, 'project-a', env, 'review')).ok).toBe(true);
    const write = await requireProjectAccess(context, 'project-a', env, 'write');
    expect(write.ok).toBe(false);
    expect(write.response.status).toBe(403);
  });

  it('keeps viewers read-only', async () => {
    const context = { userId: 'user-a', organizationId: 'org-a', role: 'MANAGER' };
    const env = envFor({ project, member: { role: 'VIEWER', status: 'ACTIVE' } });
    expect((await requireProjectAccess(context, 'project-a', env, 'read')).ok).toBe(true);
    const write = await requireProjectAccess(context, 'project-a', env, 'write');
    expect(write.ok).toBe(false);
    expect(write.response.status).toBe(403);
  });
});


describe('audit-log authorization', () => {
  const project = { id: 'project-a', organization_id: 'org-a', status: 'ACTIVE' };

  it.each(['MANAGER'])('allows %s to read audit records', async role => {
    const result = await requireProjectAccess(
      { userId: 'user-a', organizationId: 'org-a', role: 'FIELD_AGENT' },
      'project-a',
      envFor({ project, member: { role, status: 'ACTIVE' } }),
      'audit',
    );
    expect(result.ok).toBe(true);
  });

  it.each(['FIELD_AGENT', 'REVIEWER', 'VIEWER'])('denies %s access to audit records', async role => {
    const result = await requireProjectAccess(
      { userId: 'user-a', organizationId: 'org-a', role: 'MANAGER' },
      'project-a',
      envFor({ project, member: { role, status: 'ACTIVE' } }),
      'audit',
    );
    expect(result.ok).toBe(false);
    expect(result.response.status).toBe(403);
  });

  it.each(['OWNER', 'ADMIN'])('allows organization %s to audit its own project', async role => {
    const result = await requireProjectAccess(
      { userId: 'user-a', organizationId: 'org-a', role },
      'project-a',
      envFor({ project, member: null }),
      'audit',
    );
    expect(result.ok).toBe(true);
  });
});


describe('inactive and missing project boundaries', () => {
  const context = { userId: 'user-a', organizationId: 'org-a', role: 'FIELD_AGENT' };

  it('rejects a project that is not active before checking membership', async () => {
    const result = await requireProjectAccess(
      context,
      'project-a',
      envFor({ project: { id: 'project-a', organization_id: 'org-a', status: 'SUSPENDED' }, member: { role: 'FIELD_AGENT', status: 'ACTIVE' } }),
      'read',
    );
    expect(result.ok).toBe(false);
    expect(result.response.status).toBe(403);
  });

  it('rejects an inactive project membership', async () => {
    const result = await requireProjectAccess(
      context,
      'project-a',
      envFor({ project: { id: 'project-a', organization_id: 'org-a', status: 'ACTIVE' }, member: { role: 'MANAGER', status: 'SUSPENDED' } }),
      'write',
    );
    expect(result.ok).toBe(false);
    expect(result.response.status).toBe(403);
  });

  it('rejects missing project context without querying the database', async () => {
    let queries = 0;
    const env = { DB: { prepare() { queries += 1; throw new Error('unexpected database query'); } } };
    const result = await requireProjectAccess(context, '', env, 'read');
    expect(result.ok).toBe(false);
    expect(result.response.status).toBe(400);
    expect(queries).toBe(0);
  });

  it('fails closed for an unknown permission name', async () => {
    const result = await requireProjectAccess(
      context,
      'project-a',
      envFor({ project: { id: 'project-a', organization_id: 'org-a', status: 'ACTIVE' }, member: { role: 'MANAGER', status: 'ACTIVE' } }),
      'unknown_permission',
    );
    expect(result.ok).toBe(false);
    expect(result.response.status).toBe(403);
  });
});
