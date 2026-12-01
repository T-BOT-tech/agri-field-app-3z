import { describe, expect, it } from 'vitest';
import { handleSchemasLatest, handleTemplates } from '../index.js';

function mockEnv({ member = { role: 'VIEWER', status: 'ACTIVE' }, schema = { schema_id: 'schema-1', organization_id: 'org-1', project_id: null, version: 2 }, templates = [] } = {}) {
  const calls = [];
  return {
    calls,
    DB: {
      prepare(sql) {
        return {
          bind(...args) {
            calls.push({ sql, args });
            return {
              async first() {
                if (sql.includes('FROM projects')) return { id: args[0], organization_id: 'org-1', status: 'ACTIVE' };
                if (sql.includes('FROM project_members')) return member;
                if (sql.includes('FROM survey_schemas')) return schema;
                return null;
              },
              async all() {
                if (sql.includes('FROM survey_schemas')) return { results: templates };
                return { results: [] };
              },
            };
          },
        };
      },
    },
  };
}

const context = { userId: 'user-1', organizationId: 'org-1', role: 'FIELD_AGENT' };
const url = path => new URL(`https://worker.test${path}`);

describe('project-scoped schema and template reads', () => {
  it('limits schema lookup without a project to organization-wide schemas', async () => {
    const env = mockEnv();
    const response = await handleSchemasLatest(url('/api/schemas/latest?schema_id=schema-1'), env, context);
    expect(response.status).toBe(200);
    const query = env.calls.find(call => call.sql.includes('FROM survey_schemas'));
    expect(query.sql).toContain('(project_id IS NULL OR project_id = ?)');
    expect(query.args).toEqual(['schema-1', 'org-1', null, null]);
  });

  it('requires project membership before returning project-specific schemas', async () => {
    const env = mockEnv({ schema: { schema_id: 'schema-1', organization_id: 'org-1', project_id: 'project-1', version: 2 } });
    const response = await handleSchemasLatest(url('/api/schemas/latest?schema_id=schema-1&project_id=project-1'), env, context);
    expect(response.status).toBe(200);
    expect(env.calls.some(call => call.sql.includes('FROM project_members'))).toBe(true);
    expect(env.calls.find(call => call.sql.includes('FROM survey_schemas')).args).toEqual(['schema-1', 'org-1', 'project-1', 'project-1']);
  });

  it('does not return project-specific templates when no project is selected', async () => {
    const env = mockEnv({ templates: [{ template_id: 'org-template' }] });
    const response = await handleTemplates(env, context, url('/api/v1/templates'));
    expect(response.status).toBe(200);
    const query = env.calls.find(call => call.sql.includes('FROM survey_schemas'));
    expect(query.sql).toContain('(project_id IS NULL OR project_id = ?)');
    expect(query.args).toEqual(['org-1', null]);
  });

  it('requires membership before returning templates for a selected project', async () => {
    const env = mockEnv({ templates: [{ template_id: 'project-template' }] });
    const response = await handleTemplates(env, context, url('/api/v1/templates?project_id=project-1'));
    expect(response.status).toBe(200);
    expect(env.calls.some(call => call.sql.includes('FROM project_members'))).toBe(true);
    expect(env.calls.find(call => call.sql.includes('FROM survey_schemas')).args).toEqual(['org-1', 'project-1']);
  });

  it('rejects a user without project membership before reading project templates', async () => {
    const env = mockEnv({ member: null });
    const response = await handleTemplates(env, context, url('/api/v1/templates?project_id=project-1'));
    expect(response.status).toBe(403);
    expect(env.calls.some(call => call.sql.includes('FROM survey_schemas'))).toBe(false);
  });
});
