import { describe, expect, it } from 'vitest';
import { handleOperationalApi } from '../operational-api.js';
import { handleEvidenceConflictApi } from '../evidence-api.js';
import { handleFarmOperationsApi, validateFarmSyncResource } from '../farm-operations-api.js';
function mockFarmEnv({ memberRole = 'MANAGER', farmer = { farmer_id: 'farmer-1' }, farm = { farm_id: 'farm-1' }, plot = { plot_id: 'plot-1' }, activePlotLink = { farm_plot_id: 'farmplot-1' }, cycle = { cycle_id: 'cycle-1', farm_id: 'farm-1', plot_id: 'plot-1' } } = {}) {
  const calls = [];
  const env = {
    DB: {
      prepare(sql) {
        return {
          bind(...args) {
            calls.push({ sql, args });
            return {
              async first() {
                if (sql.includes('FROM projects')) return { id: 'project-1', organization_id: 'org-1', status: 'ACTIVE' };
                if (sql.includes('FROM project_members')) return { user_id: 'user-1', project_id: 'project-1', status: 'ACTIVE', role: memberRole };
                if (sql.includes('FROM farmers')) return farmer;
                if (sql.includes('FROM farms')) return farm;
                if (sql.includes('FROM plots')) return plot;
                if (sql.includes('FROM farm_plots')) return activePlotLink;
                if (sql.includes('FROM crop_cycles')) return cycle;
                if (sql.includes('COUNT(*)')) return { count: 0 };
                return null;
              },
              async all() { return { results: [] }; },
              async run() { return { meta: { changes: 1 } }; },
              sql,
              args,
            };
          },
        };
      },
      async batch(statements) {
        return statements.map((statement) => {
          calls.push({ sql: statement.sql, args: statement.args, batch: true });
          return { meta: { changes: 1 } };
        });
      },
    },
    _calls: calls,
  };
  return env;
}

const context = { userId: 'user-1', organizationId: 'org-1', role: 'MANAGER', deviceId: 'device-1' };

function mockEnv({ farmer = { farmer_id: 'farmer-1', version: 2, deleted_at: null }, project = true, memberRole = 'MANAGER', plotDependents = { surveys: 0, evidence: 0 } } = {}) {
  const calls = [];
  const env = {
    DB: {
      prepare(sql) {
        return {
          bind(...args) {
            calls.push({ sql, args });
            return {
              async first() {
                if (sql.includes('FROM projects')) return project ? { id: args[0], organization_id: 'org-1', status: 'ACTIVE' } : null;
                if (sql.includes('FROM project_members')) return { user_id: 'user-1', project_id: 'project-1', status: 'ACTIVE', role: memberRole };
                if (sql.includes('FROM farmers') && sql.includes('farmer_id')) return farmer;
                if (sql.includes('FROM surveys') && sql.includes('COUNT(*)')) return { count: plotDependents.surveys };
                if (sql.includes('FROM evidence') && sql.includes('COUNT(*)')) return { count: plotDependents.evidence };
                if (sql.includes('FROM plots')) return { plot_id: 'plot-1', farmer_id: 'farmer-1', version: 2, geometry_type: 'Point', geojson_data: '{"type":"Point","coordinates":[38.7,9.0]}', area_hectares: 0.2, eudr_deforestation_risk: 'UNKNOWN' };
                return null;
              },
              async all() { return { results: [] }; },
              sql,
              args,
              async run() { return { meta: { changes: 1 } }; },
            };
          },
        };
      },
      async batch(statements) {
        return statements.map((statement, index) => {
          calls.push({ sql: statement.sql, args: statement.args, batch: true });
          return { meta: { changes: index === 0 ? 1 : 1 } };
        });
      },
    },
    _calls: calls,
  };
  return env;
}

function url(path) { return new URL(`https://worker.test${path}`); }

function request(method, path, body, headers = {}) {
  return new Request(url(path), {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe('operational API boundaries', () => {
  it('requires a project boundary', async () => {
    const response = await handleOperationalApi(request('GET', '/api/v1/farmers'), mockEnv(), context, url('/api/v1/farmers'));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'project_id_required' });
  });

  it('does not expose soft-deleted farmers in list queries', async () => {
    const env = mockEnv();
    const target = url('/api/v1/farmers?project_id=project-1');
    await handleOperationalApi(request('GET', target.pathname + target.search), env, context, target);
    expect(env._calls.find((call) => call.sql.includes('FROM farmers') && call.sql.includes('ORDER BY')).sql).toContain('deleted_at IS NULL');
  });

  it('rejects a stale farmer update before writing', async () => {
    const env = mockEnv({ farmer: { farmer_id: 'farmer-1', version: 2, deleted_at: null } });
    const target = url('/api/v1/farmers/farmer-1?project_id=project-1');
    const response = await handleOperationalApi(request('PUT', target.pathname + target.search, { first_name: 'Updated', version: 1 }), env, context, target);
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'version_conflict', current_version: 2 });
    expect(env._calls.filter((call) => call.sql.startsWith('UPDATE farmers SET'))).toHaveLength(0);
  });

  it('rejects a plot update referencing a farmer outside the authorized project', async () => {
    const env = mockEnv({ farmer: null });
    const target = url('/api/v1/plots/plot-1?project_id=project-1');
    const response = await handleOperationalApi(request('PUT', target.pathname + target.search, { farmer_id: 'farmer-other', version: 2 }), env, context, target);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'farmer_not_found' });
  });

  it('blocks field agents from deleting project records', async () => {
    const env = mockEnv({ memberRole: 'FIELD_AGENT' });
    const fieldAgent = { ...context, role: 'FIELD_AGENT' };
    const target = url('/api/v1/farmers/farmer-1?project_id=project-1');
    const response = await handleOperationalApi(request('DELETE', target.pathname + target.search), env, fieldAgent, target);
    expect(response.status).toBe(403);
    expect(env._calls.some(call => call.sql.startsWith('UPDATE farmers SET deleted_at') || call.sql.startsWith('DELETE FROM plots'))).toBe(false);
  });

  it('allows a project manager to soft-delete a farmer', async () => {
    const env = mockEnv({ memberRole: 'MANAGER' });
    const target = url('/api/v1/farmers/farmer-1?project_id=project-1');
    const response = await handleOperationalApi(request('DELETE', target.pathname + target.search), env, context, target);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ deleted: true, id: 'farmer-1' });
    expect(env._calls.some(call => call.sql.startsWith('UPDATE farmers SET deleted_at'))).toBe(true);
  });





  it('enforces plot dependency checks inside the DELETE statement to close races', async () => {
    const env = mockEnv();
    const target = url('/api/v1/plots/plot-1?project_id=project-1');
    const response = await handleOperationalApi(request('DELETE', target.pathname + target.search), env, context, target);
    expect(response.status).toBe(200);
    const deletion = env._calls.find(call => call.sql.startsWith('DELETE FROM plots'));
    expect(deletion.sql).toContain('NOT EXISTS (SELECT 1 FROM surveys');
    expect(deletion.sql).toContain('NOT EXISTS (SELECT 1 FROM evidence');
  });

  it('prevents hard-deleting plots that still have surveys or evidence', async () => {
    const env = mockEnv({ plotDependents: { surveys: 2, evidence: 1 } });
    const target = url('/api/v1/plots/plot-1?project_id=project-1');
    const response = await handleOperationalApi(request('DELETE', target.pathname + target.search), env, context, target);
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: 'resource_has_dependents',
      dependencies: { surveys: 2, evidence: 1 },
    });
    expect(env._calls.some(call => call.sql.startsWith('DELETE FROM plots'))).toBe(false);
  });

  it('forces tenant and actor fields on farmer creation', async () => {
    const env = mockEnv();
    const target = url('/api/v1/farmers?project_id=project-1');
    const response = await handleOperationalApi(request('POST', target.pathname + target.search, {
      farmer_id: 'farmer-new', first_name: 'A', last_name: 'B', village_name: 'Village',
      organization_id: 'attacker-org', project_id: 'attacker-project', created_by: 'attacker-user', updated_by: 'attacker-user',
      created_at: '2000-01-01T00:00:00.000Z', deleted_at: '2000-01-01T00:00:00.000Z',
      sync_status: 'SYNCED', device_id: 'attacker-device', version: 99,
    }, { 'X-Device-ID': 'device-verified' }), env, context, target);
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.organization_id).toBe('org-1');
    expect(body.project_id).toBe('project-1');
    expect(body.created_by).toBe('user-1');
    expect(body.updated_by).toBe('user-1');
    expect(body.version).toBe(1);
    expect(body.deleted_at).toBeNull();
    expect(body.sync_status).toBe('PENDING');
    expect(body.device_id).toBe('device-verified');
    expect(body.created_at).not.toBe('2000-01-01T00:00:00.000Z');
    const createAudit = env._calls.find(call => call.sql.includes('INSERT INTO audit_log') && call.args[2] === 'CREATE');
    expect(createAudit.args[6]).toBe('device-verified');
  });

  it('allows a farmer to be registered with preferred name only', async () => {
    const env = mockEnv();
    const target = url('/api/v1/farmers?project_id=project-1');
    const response = await handleOperationalApi(request('POST', target.pathname + target.search, {
      farmer_id: 'farmer-minimal', first_name: 'Aster',
    }), env, context, target);
    expect(response.status).toBe(201);
    const insert = env._calls.find(call => call.sql.startsWith('INSERT INTO farmers'));
    expect(insert.sql).toContain('first_name');
    expect(insert.sql).not.toContain('last_name');
    expect(insert.sql).not.toContain('village_name');
    expect(insert.sql).not.toContain('qr_code_hash');
  });

  it('prevents ordinary write permission from soft-deleting a farmer through PUT', async () => {
    const env = mockEnv({ memberRole: 'FIELD_AGENT' });
    const fieldAgent = { ...context, role: 'FIELD_AGENT' };
    const target = url('/api/v1/farmers/farmer-1?project_id=project-1');
    const response = await handleOperationalApi(request('PUT', target.pathname + target.search, {
      deleted_at: '2026-12-01T00:00:00.000Z', version: 2,
    }), env, fieldAgent, target);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'field_managed_by_server', field: 'deleted_at' });
    expect(env._calls.some(call => call.sql.startsWith('UPDATE farmers SET'))).toBe(false);
  });

  it('prevents clients from spoofing update actor and sync metadata', async () => {
    const env = mockEnv();
    const target = url('/api/v1/farmers/farmer-1?project_id=project-1');
    const response = await handleOperationalApi(request('PUT', target.pathname + target.search, {
      first_name: 'Changed', updated_by: 'attacker-user', version: 2,
    }), env, context, target);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'field_managed_by_server', field: 'updated_by' });
    expect(env._calls.some(call => call.sql.startsWith('UPDATE farmers SET'))).toBe(false);
  });

  it('rejects client-supplied EUDR risk on plot create', async () => {
    const env = mockEnv();
    const target = url('/api/v1/plots?project_id=project-1');
    const response = await handleOperationalApi(request('POST', target.pathname + target.search, {
      plot_id: 'plot-new', geometry_type: 'Point',
      geojson_data: { type: 'Point', coordinates: [38.7, 9.0] },
      area_hectares: 0.2, eudr_deforestation_risk: 'FAIL',
    }), env, context, target);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'field_managed_by_server', field: 'eudr_deforestation_risk' });
    expect(env._calls.some(call => call.sql.startsWith('INSERT INTO plots'))).toBe(false);
  });
  it('validates operational plot geometry and derives area and risk on create', async () => {
    const env = mockEnv();
    const target = url('/api/v1/plots?project_id=project-1');
    const response = await handleOperationalApi(request('POST', target.pathname + target.search, {
      plot_id: 'plot-new', geometry_type: 'Point',
      geojson_data: { type: 'Point', coordinates: [38.7, 9.0] },
      area_hectares: 0.2,
    }), env, context, target);
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.area_hectares).toBe(0.2);
    expect(body.eudr_deforestation_risk).toBe('UNKNOWN');
    expect(body.geojson_data).toBe('{"type":"Point","coordinates":[38.7,9]}');
  });

  it('rejects invalid operational plot geometry before insert', async () => {
    const env = mockEnv();
    const target = url('/api/v1/plots?project_id=project-1');
    const response = await handleOperationalApi(request('POST', target.pathname + target.search, {
      plot_id: 'plot-invalid', geometry_type: 'Polygon',
      geojson_data: { type: 'Polygon', coordinates: [[[0,0],[1,1],[0,1],[1,0],[0,0]]] },
      area_hectares: 1,
    }), env, context, target);
    expect(response.status).toBe(422);
    expect((await response.json()).error).toBe('self_intersecting_polygon');
    expect(env._calls.some(call => call.sql.startsWith('INSERT INTO plots'))).toBe(false);
  });

  it('rejects client-supplied plot risk on update', async () => {
    const env = mockEnv();
    const target = url('/api/v1/plots/plot-1?project_id=project-1');
    const response = await handleOperationalApi(request('PUT', target.pathname + target.search, {
      eudr_deforestation_risk: 'FAIL', version: 2,
    }), env, context, target);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'field_managed_by_server', field: 'eudr_deforestation_risk' });
    expect(env._calls.some(call => call.sql.startsWith('UPDATE plots SET'))).toBe(false);
  });

  it('rejects invalid plot geometry on update before writing', async () => {
    const env = mockEnv();
    const target = url('/api/v1/plots/plot-1?project_id=project-1');
    const response = await handleOperationalApi(request('PUT', target.pathname + target.search, {
      geometry_type: 'Polygon',
      geojson_data: { type: 'Polygon', coordinates: [[[0,0],[1,1],[0,1],[1,0],[0,0]]] },
      area_hectares: 1, version: 2,
    }), env, context, target);
    expect(response.status).toBe(422);
    expect((await response.json()).error).toBe('self_intersecting_polygon');
    expect(env._calls.some(call => call.sql.startsWith('UPDATE plots SET'))).toBe(false);
  });

});


describe('farm operations sync validation', () => {
  it('rejects a second active farm association for the same plot', async () => {
    const env = mockFarmEnv({ activePlotLink: { farm_plot_id: 'farmplot-existing' } });
    const result = await validateFarmSyncResource(env, context, 'project-1', 'FARM_PLOT', {
      farm_plot_id: 'farmplot-new', farm_id: 'farm-1', plot_id: 'plot-1', valid_to: null,
    });
    expect(result).toEqual({ error: 'plot_already_linked_to_farm', field: 'plot_id', status: 409 });
  });

  it('allows an update to retain its own active farm-plot association', async () => {
    const env = mockFarmEnv({ activePlotLink: { farm_plot_id: 'farmplot-existing' } });
    const result = await validateFarmSyncResource(env, context, 'project-1', 'FARM_PLOT', {
      farm_plot_id: 'farmplot-existing', farm_id: 'farm-1', plot_id: 'plot-1', valid_to: null,
    });
    expect(result).toBeNull();
  });
});

describe('farm operations API boundaries', () => {
  it('creates a farm within the active organization and project', async () => {
    const env = mockFarmEnv();
    const target = url('/api/v1/farms?project_id=project-1');
    const response = await handleFarmOperationsApi(request('POST', target.pathname + target.search, {
      farm_id: 'farm-new', farm_name: 'Coffee holding', approximate_area_ha: 2.5, country_code: 'ET',
    }), env, context, target);
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body).toMatchObject({ farm_id: 'farm-new', organization_id: 'org-1', project_id: 'project-1', version: 1 });
    expect(env._calls.some(call => call.sql.startsWith('INSERT INTO farms'))).toBe(true);
  });

  it('rejects a farmer–farm relationship when the farmer is outside the active project', async () => {
    const env = mockFarmEnv({ farmer: null });
    const target = url('/api/v1/farmer-farms?project_id=project-1');
    const response = await handleFarmOperationsApi(request('POST', target.pathname + target.search, {
      relationship_id: 'rel-1', farmer_id: 'farmer-outside', farm_id: 'farm-1', relationship_type: 'TENANT_LESSEE',
    }), env, context, target);
    expect(response.status).toBe(404);
    expect((await response.json()).error).toBe('farmer_not_found');
    expect(env._calls.some(call => call.sql.startsWith('INSERT INTO farmer_farms'))).toBe(false);
  });

  it('requires a plot to be actively linked to its farm before creating a crop cycle', async () => {
    const env = mockFarmEnv({ activePlotLink: null });
    const target = url('/api/v1/crop-cycles?project_id=project-1');
    const response = await handleFarmOperationsApi(request('POST', target.pathname + target.search, {
      cycle_id: 'cycle-new', farm_id: 'farm-1', plot_id: 'plot-1', crop_name: 'Coffee', status: 'PLANTED',
    }), env, context, target);
    expect(response.status).toBe(422);
    expect((await response.json()).error).toBe('plot_not_linked_to_farm');
  });

  it('rejects impossible crop-cycle dates before inserting', async () => {
    const env = mockFarmEnv();
    const target = url('/api/v1/crop-cycles?project_id=project-1');
    const response = await handleFarmOperationsApi(request('POST', target.pathname + target.search, {
      cycle_id: 'cycle-invalid-date', farm_id: 'farm-1', crop_name: 'Coffee',
      planting_date: '2026-02-31', status: 'PLANTED',
    }), env, context, target);
    expect(response.status).toBe(422);
    expect((await response.json()).error).toBe('invalid_crop_cycle_date');
    expect(env._calls.some(call => call.sql.startsWith('INSERT INTO crop_cycles'))).toBe(false);
  });

  it('rejects stale farm edits using optimistic version checks', async () => {
    const env = mockFarmEnv({ farm: { farm_id: 'farm-1', farm_name: 'Old name', version: 3 } });
    const target = url('/api/v1/farms/farm-1?project_id=project-1');
    const response = await handleFarmOperationsApi(request('PUT', target.pathname + target.search, {
      farm_name: 'New name', version: 2,
    }), env, context, target);
    expect(response.status).toBe(409);
    expect((await response.json()).current_version).toBe(3);
    expect(env._calls.some(call => call.sql.startsWith('UPDATE farms SET'))).toBe(false);
  });

  it('requires manager permission to delete farm domain records', async () => {
    const env = mockFarmEnv({ memberRole: 'FIELD_AGENT' });
    const target = url('/api/v1/farms/farm-1?project_id=project-1');
    const response = await handleFarmOperationsApi(request('DELETE', target.pathname + target.search), env, { ...context, role: 'FIELD_AGENT' }, target);
    expect(response.status).toBe(403);
  });
});


describe('farm-domain conflict snapshot application', () => {
  const cases = [
    { type: 'FARM', idField: 'farm_id', id: 'farm-1', current: { farm_id: 'farm-1', farm_name: 'Old farm', version: 2 }, incoming: { farm_id: 'farm-1', farm_name: 'Updated farm', version: 3 } },
    { type: 'FARMER_FARM', idField: 'relationship_id', id: 'relationship-1', current: { relationship_id: 'relationship-1', farmer_id: 'farmer-1', farm_id: 'farm-1', relationship_type: 'HOUSEHOLD', version: 2 }, incoming: { relationship_id: 'relationship-1', farmer_id: 'farmer-1', farm_id: 'farm-1', relationship_type: 'TENANT_LESSEE', version: 3 } },
    { type: 'FARM_PLOT', idField: 'farm_plot_id', id: 'farm-plot-1', current: { farm_plot_id: 'farm-plot-1', farm_id: 'farm-1', plot_id: 'plot-1', valid_from: '2026-01-01', valid_to: null, version: 2 }, incoming: { farm_plot_id: 'farm-plot-1', farm_id: 'farm-1', plot_id: 'plot-1', valid_from: '2026-01-01', valid_to: null, version: 3 } },
    { type: 'CROP_CYCLE', idField: 'cycle_id', id: 'cycle-1', current: { cycle_id: 'cycle-1', farm_id: 'farm-1', crop_name: 'Coffee', status: 'PLANNED', version: 2 }, incoming: { cycle_id: 'cycle-1', farm_id: 'farm-1', crop_name: 'Coffee', status: 'GROWING', version: 3 } },
    { type: 'PRODUCTION_RECORD', idField: 'production_id', id: 'production-1', current: { production_id: 'production-1', farm_id: 'farm-1', record_type: 'ESTIMATE', product_name: 'Coffee', quantity: 10, unit: 'kg', period_start: '2026-01-01', period_end: '2026-01-31', version: 2 }, incoming: { production_id: 'production-1', farm_id: 'farm-1', record_type: 'ACTUAL', product_name: 'Coffee', quantity: 12, unit: 'kg', period_start: '2026-01-01', period_end: '2026-01-31', version: 3 } },
  ];

  function conflictEnv(testCase, overrides = {}) {
    const calls = [];
    const conflict = {
      conflict_id: 'conflict-1', organization_id: 'org-1', project_id: 'project-1',
      entity_type: testCase.type, entity_id: testCase.id, incoming_event_id: 'event-1',
      current_version: 2, incoming_version: 3, resolution_status: 'OPEN',
      incoming_payload_json: JSON.stringify(testCase.incoming),
      ...overrides.conflict,
    };
    const current = overrides.current === undefined ? testCase.current : overrides.current;
    const env = {
      DB: {
        prepare(sql) {
          return {
            bind(...args) {
              calls.push({ sql, args });
              return {
                async first() {
                  if (sql.includes('FROM projects')) return { id: 'project-1', organization_id: 'org-1', status: 'ACTIVE' };
                  if (sql.includes('FROM project_members')) return { role: overrides.memberRole || 'MANAGER', status: 'ACTIVE' };
                  if (sql.includes('FROM conflicts')) return conflict;
                  if (sql.startsWith('SELECT * FROM farms') || sql.startsWith('SELECT * FROM farmer_farms') ||
                      sql.startsWith('SELECT * FROM farm_plots') || sql.startsWith('SELECT * FROM crop_cycles') ||
                      sql.startsWith('SELECT * FROM production_records')) return current;
                  if (sql.includes('FROM farms')) return { farm_id: 'farm-1' };
                  if (sql.includes('FROM farmers')) return { farmer_id: 'farmer-1' };
                  if (sql.includes('FROM plots')) return { plot_id: 'plot-1' };
                  if (sql.includes('FROM farm_plots')) return { farm_plot_id: testCase.id };
                  if (sql.includes('FROM crop_cycles')) return { cycle_id: 'cycle-1', farm_id: 'farm-1', plot_id: null };
                  return null;
                },
                async all() { return { results: [] }; },
                async run() { return { meta: { changes: 1 } }; },
                sql,
                args,
              };
            },
          };
        },
        async batch(statements) {
          calls.push(...statements.map(statement => ({ sql: statement.sql, args: statement.args, batch: true })));
          return statements.map(() => ({ meta: { changes: 1 } }));
        },
      },
      _calls: calls,
    };
    return env;
  }

  for (const testCase of cases) {
    it(`applies a validated incoming ${testCase.type} snapshot and records the transition`, async () => {
      const env = conflictEnv(testCase);
      const target = url('/api/v1/conflicts/conflict-1?project_id=project-1');
      const response = await handleEvidenceConflictApi(request('PUT', target.pathname + target.search, { action: 'APPLY_INCOMING' }), env, context, target);
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ conflict_id: 'conflict-1', resolution_status: 'APPLIED', entity_type: testCase.type, entity_id: testCase.id, version: 3 });
      const writes = env._calls.filter(call => call.batch);
      expect(writes).toHaveLength(4);
      expect(writes[0].sql).toContain('UPDATE ');
      expect(writes[1].sql).toContain("SET status = 'APPLIED'");
      expect(writes[2].sql).toContain("SET resolution_status = 'APPLIED'");
      expect(writes[3].sql).toContain('INSERT INTO audit_log');
    });
  }

  it('rejects a stale entity version without issuing a batch', async () => {
    const testCase = cases[0];
    const env = conflictEnv(testCase, { current: { ...testCase.current, version: 4 } });
    const target = url('/api/v1/conflicts/conflict-1?project_id=project-1');
    const response = await handleEvidenceConflictApi(request('PUT', target.pathname + target.search, { action: 'APPLY_INCOMING' }), env, context, target);
    expect(response.status).toBe(409);
    expect((await response.json()).error).toBe('version_conflict');
    expect(env._calls.some(call => call.batch)).toBe(false);
  });

  it('rejects malformed incoming snapshots without changing the entity', async () => {
    const testCase = cases[0];
    const env = conflictEnv(testCase, { conflict: { incoming_payload_json: '{broken' } });
    const target = url('/api/v1/conflicts/conflict-1?project_id=project-1');
    const response = await handleEvidenceConflictApi(request('PUT', target.pathname + target.search, { action: 'APPLY_INCOMING' }), env, context, target);
    expect(response.status).toBe(422);
    expect((await response.json()).error).toBe('incoming_snapshot_invalid');
    expect(env._calls.some(call => call.batch)).toBe(false);
  });

  it('rejects cross-project farmer references in an incoming relationship snapshot', async () => {
    const testCase = cases[1];
    const env = conflictEnv(testCase);
    env.DB.prepare = (sql) => ({ sql, bind(...args) {
      env._calls.push({ sql, args });
      return { async first() {
        if (sql.includes('FROM projects')) return { id: 'project-1', organization_id: 'org-1', status: 'ACTIVE' };
        if (sql.includes('FROM project_members')) return { role: 'MANAGER', status: 'ACTIVE' };
        if (sql.includes('FROM conflicts')) return { conflict_id: 'conflict-1', organization_id: 'org-1', project_id: 'project-1', entity_type: testCase.type, entity_id: testCase.id, incoming_event_id: 'event-1', current_version: 2, incoming_version: 3, resolution_status: 'OPEN', incoming_payload_json: JSON.stringify({ ...testCase.incoming, farmer_id: 'farmer-outside' }) };
        if (sql.includes('SELECT * FROM farmer_farms')) return testCase.current;
        if (sql.includes('FROM farms')) return { farm_id: 'farm-1' };
        if (sql.includes('FROM farmers')) return null;
        return null;
      }, async all() { return { results: [] }; } };
    }});
    const target = url('/api/v1/conflicts/conflict-1?project_id=project-1');
    const response = await handleEvidenceConflictApi(request('PUT', target.pathname + target.search, { action: 'APPLY_INCOMING' }), env, context, target);
    expect(response.status).toBe(404);
    expect((await response.json()).error).toBe('farmer_not_found');
    expect(env._calls.some(call => call.batch)).toBe(false);
  });

  it('blocks field agents from applying incoming conflict snapshots', async () => {
    const testCase = cases[0];
    const env = conflictEnv(testCase, { memberRole: 'FIELD_AGENT' });
    const fieldAgent = { ...context, role: 'FIELD_AGENT' };
    const target = url('/api/v1/conflicts/conflict-1?project_id=project-1');
    const response = await handleEvidenceConflictApi(request('PUT', target.pathname + target.search, { action: 'APPLY_INCOMING' }), env, fieldAgent, target);
    expect(response.status).toBe(403);
    expect((await response.json()).error).toBe('forbidden');
    expect(env._calls.some(call => call.batch)).toBe(false);
  });

  it('rejects invalid farmer-farm relationship types before writing', async () => {
    const testCase = cases[1];
    const env = conflictEnv(testCase, {
      conflict: { incoming_payload_json: JSON.stringify({ ...testCase.incoming, relationship_type: 'LAND_TITLE_VERIFIED' }) },
    });
    const target = url('/api/v1/conflicts/conflict-1?project_id=project-1');
    const response = await handleEvidenceConflictApi(request('PUT', target.pathname + target.search, { action: 'APPLY_INCOMING' }), env, context, target);
    expect(response.status).toBe(422);
    expect((await response.json()).error).toBe('invalid_relationship_type');
    expect(env._calls.some(call => call.batch)).toBe(false);
  });

  it('rejects negative production quantities before writing', async () => {
    const testCase = cases[4];
    const env = conflictEnv(testCase, {
      conflict: { incoming_payload_json: JSON.stringify({ ...testCase.incoming, quantity: -1 }) },
    });
    const target = url('/api/v1/conflicts/conflict-1?project_id=project-1');
    const response = await handleEvidenceConflictApi(request('PUT', target.pathname + target.search, { action: 'APPLY_INCOMING' }), env, context, target);
    expect(response.status).toBe(422);
    expect((await response.json()).error).toBe('invalid_quantity');
    expect(env._calls.some(call => call.batch)).toBe(false);
  });

  it('returns the fresh scoped server snapshot after keeping the server version', async () => {
    const testCase = cases.find(item => item.type === 'FARM');
    const env = conflictEnv(testCase);
    const target = url('/api/v1/conflicts/conflict-1?project_id=project-1');
    const response = await handleEvidenceConflictApi(
      request('PUT', target.pathname + target.search, { resolution_status: 'REJECTED' }),
      env, context, target,
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.resolution_status).toBe('REJECTED');
    expect(body.current_payload_json).toBe(JSON.stringify(testCase.current));
    expect(body.version).toBe(testCase.current.version);
    expect(env._calls.some(call => call.sql.startsWith('SELECT * FROM farms WHERE farm_id = ? AND organization_id = ? AND project_id = ?'))).toBe(true);
  });

  it('does not apply an already-resolved conflict', async () => {
    const testCase = cases[0];
    const env = conflictEnv(testCase, { conflict: { resolution_status: 'REJECTED' } });
    const target = url('/api/v1/conflicts/conflict-1?project_id=project-1');
    const response = await handleEvidenceConflictApi(request('PUT', target.pathname + target.search, { action: 'APPLY_INCOMING' }), env, context, target);
    expect(response.status).toBe(409);
    expect((await response.json()).error).toBe('already_resolved');
    expect(env._calls.some(call => call.batch)).toBe(false);
  });
});
