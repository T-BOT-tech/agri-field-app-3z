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
