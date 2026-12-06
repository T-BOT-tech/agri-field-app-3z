import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ calls: [], opened: 0, hasVersion: false, database: null, draftRow: null, plotRow: null, plotConflict: null, failRunSqlIncludes: null }));

vi.mock('expo-sqlite', () => ({
  openDatabaseAsync: vi.fn(async () => {
    state.opened += 1;
    const database = {
      execAsync: vi.fn(async (sql) => { state.calls.push({ kind: 'exec', sql }); }),
      getAllAsync: vi.fn(async (sql) => {
        state.calls.push({ kind: 'all', sql });
        if (sql.startsWith('PRAGMA table_info')) {
          return state.hasVersion
            ? [{ name: 'farmer_id' }, { name: 'version' }]
            : [{ name: 'farmer_id' }];
        }
        return [];
      }),
      getFirstAsync: vi.fn(async (sql, ...params) => {
        state.calls.push({ kind: 'first', sql, params });
        if (sql.includes('FROM mapping_drafts')) return state.draftRow?.farmer_id === params[1] ? state.draftRow : null;
        if (sql.includes('FROM "plots"')) return sql.includes('AND "farmer_id"') ? state.plotRow : state.plotConflict;
        return { farmer_id: 'farmer-1', first_name: 'A', last_name: 'B', version: 1 };
      }),
      runAsync: vi.fn(async (sql, ...params) => {
        state.calls.push({ kind: 'run', sql, params });
        if (state.failRunSqlIncludes && sql.includes(state.failRunSqlIncludes)) throw new Error('simulated_sync_enqueue_failure');
        return { changes: 1, lastInsertRowId: 1 };
      }),
      withExclusiveTransactionAsync: vi.fn(async (callback) => callback(database)),
      closeAsync: vi.fn(async () => {}),
    };
    state.database = database;
    return database;
  }),
}));

import { db } from './database';

describe('mobile SQLite adapter', () => {
  beforeEach(async () => {
    await db.close();
    state.calls = [];
    state.opened = 0;
    state.hasVersion = false;
    state.database = null;
    state.draftRow = null;
    state.plotRow = null;
    state.plotConflict = null;
    state.failRunSqlIncludes = null;
    await db.setScope('user-1', 'project-1');
  });

  afterEach(async () => {
    await db.close();
  });

  it('creates the six application tables and adds version columns to existing installs', async () => {
    await db.initialize();

    const createStatements = state.calls.filter((call) => call.kind === 'exec' && call.sql.startsWith('CREATE TABLE'));
    const versionMigrations = state.calls.filter((call) => call.kind === 'exec' && call.sql.includes('ADD COLUMN version'));
    expect(createStatements).toHaveLength(7);
    expect(state.calls.some((call) => call.kind === 'exec' && call.sql.includes('CREATE TABLE IF NOT EXISTS mapping_drafts'))).toBe(true);
    expect(versionMigrations).toHaveLength(3);
    expect(state.calls.some((call) => call.kind === 'exec' && call.sql.includes('DROP TABLE'))).toBe(false);
  });

  it('inserts a farmer and its durable sync event in one exclusive transaction', async () => {
    const farmer = {
      farmer_id: 'farmer-1',
      first_name: 'A',
      last_name: 'B',
      village_name: 'Village',
      qr_code_hash: 'qr-hash',
      version: 1,
      sync_status: 'PENDING',
    };

    await db.query('farmers').insert(farmer);

    const transaction = state.database.withExclusiveTransactionAsync;
    expect(transaction).toHaveBeenCalledTimes(1);
    const writes = state.calls.filter((call) => call.kind === 'run');
    expect(writes).toHaveLength(2);
    expect(writes[0].sql).toContain('INSERT INTO "farmers"');
    expect(writes[1].sql).toContain('INSERT INTO sync_queue');
    expect(writes[1].params[0]).toBe('FARMER');
    expect(writes[1].params[1]).toBe('farmer-1');
    expect(JSON.parse(writes[1].params[3])).toMatchObject({ farmer_id: 'farmer-1', version: 1 });
  });

  it('does not create a second sync event for server metadata-only updates', async () => {
    await db.query('farmers').update(
      { farmer_id: 'farmer-1' },
      { sync_status: 'SYNCED', version: 4 },
    );

    expect(state.database.withExclusiveTransactionAsync).toHaveBeenCalledTimes(1);
    expect(state.calls.filter((call) => call.kind === 'run')).toHaveLength(1);
    expect(state.calls.find((call) => call.kind === 'run').sql).toContain('UPDATE "farmers"');
  });

  it('saves mapping drafts transactionally without adding them to the sync queue', async () => {
    const result = await db.saveMappingDraft('farmer-1:new', 'farmer-1', null, {
      coordinates: [[38.7, 9.0]],
      gpsTrace: [{ coordinate: [38.7, 9.0], capturedAt: '2026-12-04T10:00:00.000Z' }],
      status: 'PAUSED',
    });
    expect(result.draftId).toBe('farmer-1:new');
    expect(state.database.withExclusiveTransactionAsync).toHaveBeenCalledTimes(1);
    const write = state.calls.find((call) => call.kind === 'run');
    expect(write.sql).toContain('INSERT INTO mapping_drafts');
    expect(write.sql).toContain('ON CONFLICT(draft_id) DO UPDATE');
    expect(write.params[0]).toBe('farmer-1:new');
    expect(JSON.parse(write.params[3]).status).toBe('PAUSED');
  });

  it('saves a new plot, enqueues sync, and deletes its draft in one transaction', async () => {
    const result = await db.savePlotAndDeleteMappingDraft({
      plot_id: 'plot_farmer-1:new',
      farmer_id: 'farmer-1',
      area_hectares: 1.25,
      geometry_type: 'Polygon',
      geojson_data: JSON.stringify({ type: 'Polygon', coordinates: [] }),
      eudr_deforestation_risk: 'UNKNOWN',
      sync_status: 'PENDING',
      version: 1,
      created_at: '2026-12-04T10:00:00.000Z',
      updated_at: '2026-12-04T10:00:00.000Z',
    }, 'farmer-1:new', 'farmer-1');

    expect(result).toMatchObject({ plotId: 'plot_farmer-1:new', farmerId: 'farmer-1', action: 'CREATE' });
    expect(state.database.withExclusiveTransactionAsync).toHaveBeenCalledTimes(1);
    const writes = state.calls.filter((call) => call.kind === 'run');
    expect(writes).toHaveLength(3);
    expect(writes[0].sql).toContain('INSERT INTO "plots"');
    expect(writes[1].sql).toContain('INSERT INTO sync_queue');
    expect(writes[1].params[0]).toBe('PLOT');
    expect(writes[1].params[1]).toBe('plot_farmer-1:new');
    expect(writes[2].sql).toBe('DELETE FROM mapping_drafts WHERE draft_id = ? AND farmer_id = ?');
    expect(writes[2].params).toEqual(['farmer-1:new', 'farmer-1']);
  });

  it('does not attempt to delete the mapping draft when plot sync enqueue fails', async () => {
    state.failRunSqlIncludes = 'INSERT INTO sync_queue';
    await expect(db.savePlotAndDeleteMappingDraft({
      plot_id: 'plot_farmer-1:retry', farmer_id: 'farmer-1', area_hectares: 1,
      geometry_type: 'Polygon', geojson_data: '{}', eudr_deforestation_risk: 'UNKNOWN',
      sync_status: 'PENDING', version: 1, created_at: '2026-12-05T10:00:00.000Z',
      updated_at: '2026-12-05T10:00:00.000Z',
    }, 'farmer-1:retry', 'farmer-1')).rejects.toThrow('simulated_sync_enqueue_failure');

    expect(state.database.withExclusiveTransactionAsync).toHaveBeenCalledTimes(1);
    const writes = state.calls.filter((call) => call.kind === 'run');
    expect(writes.some((call) => call.sql.startsWith('INSERT INTO "plots"'))).toBe(true);
    expect(writes.some((call) => call.sql.includes('INSERT INTO sync_queue'))).toBe(true);
    expect(writes.some((call) => call.sql.startsWith('DELETE FROM mapping_drafts'))).toBe(false);
  });

  it('updates only a plot owned by the supplied farmer before clearing the draft', async () => {
    state.plotRow = {
      plot_id: 'plot-existing', farmer_id: 'farmer-1', area_hectares: 1,
      geometry_type: 'Polygon', geojson_data: '{}', eudr_deforestation_risk: 'UNKNOWN',
      sync_status: 'PENDING', version: 3, created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
    };
    const result = await db.savePlotAndDeleteMappingDraft({
      plot_id: 'plot-existing', farmer_id: 'farmer-1', area_hectares: 2,
      geometry_type: 'Polygon', geojson_data: '{}', eudr_deforestation_risk: 'UNKNOWN',
      sync_status: 'PENDING', version: 1, updated_at: '2026-12-04T10:00:00.000Z',
    }, 'farmer-1:plot-existing', 'farmer-1');

    expect(result.action).toBe('UPDATE');
    const update = state.calls.find((call) => call.kind === 'run' && call.sql.startsWith('UPDATE "plots"'));
    expect(update.sql).toContain('WHERE "plot_id" = ? AND "farmer_id" = ?');
    expect(update.params.slice(-2)).toEqual(['plot-existing', 'farmer-1']);
    expect(JSON.parse(state.calls.find((call) => call.kind === 'run' && call.sql.includes('INSERT INTO sync_queue')).params[3]).version).toBe(4);
  });

  it('does not recreate a missing plot when the route represents an edit', async () => {
    await expect(db.savePlotAndDeleteMappingDraft({
      plot_id: 'plot-missing', farmer_id: 'farmer-1', area_hectares: 1,
      geometry_type: 'Polygon', geojson_data: '{}', eudr_deforestation_risk: 'UNKNOWN',
      sync_status: 'PENDING', version: 1,
    }, 'farmer-1:plot-missing', 'farmer-1', true)).rejects.toThrow('mapping_plot_not_found');
    expect(state.calls.filter((call) => call.kind === 'run')).toHaveLength(0);
  });

  it('rejects a plot ID already owned by another farmer without clearing the draft', async () => {
    state.plotConflict = { farmer_id: 'farmer-2' };
    await expect(db.savePlotAndDeleteMappingDraft({
      plot_id: 'plot-shared', farmer_id: 'farmer-1', area_hectares: 1,
      geometry_type: 'Polygon', geojson_data: '{}', eudr_deforestation_risk: 'UNKNOWN',
      sync_status: 'PENDING', version: 1,
    }, 'farmer-1:plot-shared', 'farmer-1')).rejects.toThrow('mapping_plot_scope_mismatch');
    expect(state.calls.filter((call) => call.kind === 'run')).toHaveLength(0);
  });

  it('restores a mapping draft and reports corrupt JSON without deleting it', async () => {
    state.draftRow = {
      draft_id: 'farmer-1:new', farmer_id: 'farmer-1', plot_id: null,
      payload_json: JSON.stringify({ coordinates: [[38.7, 9.0]], status: 'PAUSED' }),
      created_at: '2026-12-04T10:00:00.000Z', updated_at: '2026-12-04T10:01:00.000Z',
    };
    await expect(db.loadMappingDraft('farmer-1:new', 'farmer-1')).resolves.toMatchObject({
      draft_id: 'farmer-1:new', payload: { status: 'PAUSED' },
    });
    state.draftRow.payload_json = '{broken';
    await expect(db.loadMappingDraft('farmer-1:new', 'farmer-1')).rejects.toThrow('mapping_draft_corrupt');
  });

  it('does not expose a mapping draft belonging to another farmer', async () => {
    state.draftRow = {
      draft_id: 'farmer-1:new', farmer_id: 'farmer-1', plot_id: null,
      payload_json: JSON.stringify({ coordinates: [[38.7, 9.0]] }),
      created_at: '2026-12-04T10:00:00.000Z', updated_at: '2026-12-04T10:01:00.000Z',
    };
    await expect(db.loadMappingDraft('farmer-1:new', 'farmer-2')).resolves.toBeNull();
    expect(state.calls.find((call) => call.kind === 'first').params).toEqual(['farmer-1:new', 'farmer-2']);
  });

  it('deletes a mapping draft by its scoped draft identifier', async () => {
    await db.deleteMappingDraft('farmer-1:new', 'farmer-1');
    const write = state.calls.find((call) => call.kind === 'run');
    expect(write.sql).toBe('DELETE FROM mapping_drafts WHERE draft_id = ? AND farmer_id = ?');
    expect(write.params).toEqual(['farmer-1:new', 'farmer-1']);
  });

  it('rejects unfiltered updates and unknown tables before issuing SQL', async () => {
    await expect(db.query('farmers').update({}, { first_name: 'Changed' })).rejects.toThrow('database_update_requires_filter');
    expect(() => db.query('not_a_table')).toThrow('unknown_database_table');
    expect(state.opened).toBe(0);
  });
});


describe('mobile SQLite identity and project isolation', () => {
  beforeEach(async () => {
    await db.close();
    await db.setScope('user-1', 'project-1');
    state.calls = [];
    state.opened = 0;
    state.database = null;
  });
  afterEach(async () => { await db.clearScope(); });
  it('opens a separate database when the active user or project changes', async () => {
    await db.initialize();
    await db.setScope('user-2', 'project-1');
    await db.initialize();
    expect(state.opened).toBe(2);
  });
  it('refuses database access without an authenticated user and project scope', async () => {
    await db.clearScope();
    await expect(db.initialize()).rejects.toThrow('database_scope_required');
    expect(state.opened).toBe(0);
  });
});
