import { describe, expect, it } from 'vitest';
import { handleSchemasLatest } from '../index.js';

function makeEnv(schema = { schema_id: 'coffee_survey', version: 2, project_id: 'project-1', is_active: 1 }) {
  const calls = [];
  return {
    calls,
    DB: {
      prepare(query) {
        return {
          bind(...args) {
            calls.push({ query, args });
            return {
              first: async () => {
                if (query.includes('FROM projects')) return { id: 'project-1', organization_id: 'org-1', status: 'ACTIVE' };
                if (query.includes('FROM survey_schemas')) return schema;
                return null;
              },
            };
          },
        };
      },
    },
  };
}

const context = { userId: 'owner-1', organizationId: 'org-1', role: 'OWNER' };

describe('handleSchemasLatest', () => {
  it('requires project read access and prefers an active project schema over an organization schema', async () => {
    const env = makeEnv();
    const url = new URL('https://worker.test/api/schemas/latest?schema_id=coffee_survey&project_id=project-1');
    const response = await handleSchemasLatest(url, env, context);

    expect(response.status).toBe(200);
    const schemaQuery = env.calls.find(call => call.query.includes('FROM survey_schemas'));
    expect(schemaQuery.query).toContain('is_active = 1');
    expect(schemaQuery.query).toContain('ORDER BY CASE WHEN project_id = ? THEN 0 ELSE 1 END');
    expect(schemaQuery.args).toEqual(['coffee_survey', 'org-1', 'project-1', 'project-1']);
  });

  it('does not return inactive schemas', async () => {
    const env = makeEnv(null);
    const url = new URL('https://worker.test/api/schemas/latest?schema_id=coffee_survey');
    const response = await handleSchemasLatest(url, env, context);

    expect(response.status).toBe(404);
    const schemaQuery = env.calls.find(call => call.query.includes('FROM survey_schemas'));
    expect(schemaQuery.query).toContain('is_active = 1');
  });

  it('limits an unscoped request to organization-wide schemas', async () => {
    const env = makeEnv({ schema_id: 'coffee_survey', version: 1, project_id: null, is_active: 1 });
    const url = new URL('https://worker.test/api/schemas/latest?schema_id=coffee_survey');
    const response = await handleSchemasLatest(url, env, context);

    expect(response.status).toBe(200);
    const schemaQuery = env.calls.find(call => call.query.includes('FROM survey_schemas'));
    expect(schemaQuery.args).toEqual(['coffee_survey', 'org-1', null, null]);
  });
});
