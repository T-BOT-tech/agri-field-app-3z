import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ calls: [], opened: 0, hasVersion: false, legacyFarmerSchema: false, database: null, schemaVersion: 5, draftRow: null, plotRow: null, plotConflict: null, hasLaterUnresolvedQueueOperation: false, queueConfirmationChanges: 1, entityConfirmationChanges: 1 }));

vi.mock('expo-sqlite', () => ({
  openDatabaseAsync: vi.fn(async () => {
    state.opened += 1;
    const database = {
      execAsync: vi.fn(async (sql) => { state.calls.push({ kind: 'exec', sql }); }),
      getAllAsync: vi.fn(async (sql) => {
        state.calls.push({ kind: 'all', sql });
        if (sql.startsWith('PRAGMA table_info')) {
          if (sql.includes('farmers') && state.legacyFarmerSchema) return [
            { name: 'farmer_id', notnull: 0 }, { name: 'first_name', notnull: 1 },
            { name: 'last_name', notnull: 1 }, { name: 'village_name', notnull: 1 },
            { name: 'qr_code_hash', notnull: 1 }, { name: 'version', notnull: 1 },
          ];
          return state.hasVersion ? [{ name: 'farmer_id' }, { name: 'version' }] : [{ name: 'farmer_id' }];
        }
        return [];
      }),
      getFirstAsync: vi.fn(async (sql, ...params) => {
        state.calls.push({ kind: 'first', sql, params });
        if (sql === 'PRAGMA user_version') return { user_version: state.schemaVersion };
        if (sql.includes('FROM mapping_drafts')) return state.draftRow?.farmer_id === params[1] ? state.draftRow : null;
        if (sql.includes('FROM "sync_queue"')) return state.hasLaterUnresolvedQueueOperation ? { queue_id: 999 } : null;
        if (sql.includes('FROM "plots"')) return sql.includes('AND "farmer_id"') ? state.plotRow : state.plotConflict;
        return { farmer_id: 'farmer-1', first_name: 'A', last_name: 'B', version: 1 };
      }),
      runAsync: vi.fn(async (sql, ...params) => {
        state.calls.push({ kind: 'run', sql, params });
        if (sql.includes('UPDATE "sync_queue" SET status')) return { changes: state.queueConfirmationChanges, lastInsertRowId: 1 };
        if (sql.startsWith('UPDATE "farms" SET')) return { changes: state.entityConfirmationChanges, lastInsertRowId: 1 };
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
    state.schemaVersion = 5;
    state.hasVersion = false;
    state.legacyFarmerSchema = false;
    state.database = null;
    state.draftRow = null;
    state.plotRow = null;
    state.plotConflict = null;
    state.hasLaterUnresolvedQueueOperation = false;
    state.queueConfirmationChanges = 1;
    state.entityConfirmationChanges = 1;
    await db.setScope('user-1', 'project-1');
  });

  afterEach(async () => {
    await db.close();
  });

  it('creates the core application and farm-domain tables and adds version columns to existing installs', async () => {
    await db.initialize();

    const createStatements = state.calls.filter((call) => call.kind === 'exec' && call.sql.startsWith('CREATE TABLE'));
    const versionMigrations = state.calls.filter((call) => call.kind === 'exec' && call.sql.includes('ADD COLUMN version'));
    expect(createStatements).toHaveLength(12);
    expect(state.calls.some((call) => call.kind === 'exec' && call.sql.includes('CREATE TABLE IF NOT EXISTS mapping_drafts'))).toBe(true);
    expect(versionMigrations).toHaveLength(3);
    expect(state.calls.some((call) => call.kind === 'exec' && call.sql.includes('DROP TABLE'))).toBe(false);
  });

  it('rebuilds the sync queue constraint while preserving all existing queued operations', async () => {
    state.schemaVersion = 3;
    await db.initialize();
    const sql = state.calls.filter((call) => call.kind === 'exec').map((call) => call.sql).join('\
');
    expect(sql).toContain('CREATE TABLE sync_queue_v4');
    expect(sql).toContain('INSERT INTO sync_queue_v4');
    expect(sql).toContain('SELECT queue_id,entity_type,entity_id,action,priority,payload_json,idempotency_key,status,retry_count,last_error,created_at,updated_at FROM sync_queue');
    expect(sql).toContain('DROP TABLE sync_queue');
    expect(sql).toContain('ALTER TABLE sync_queue_v4 RENAME TO sync_queue');
    for (const entity of ['FARM','FARMER_FARM','FARM_PLOT','CROP_CYCLE','PRODUCTION_RECORD']) expect(sql).toContain(`SELECT '${entity}'`);
    expect(sql).toContain("SET record_state = 'PENDING_SYNC'");
    expect(sql).toContain("'PRODUCTION_RECORD'");
  });

  it('repairs orphaned pending farm records and reconciles local state from the latest queue operation in schema v5', async () => {
    state.schemaVersion = 4;
    await db.initialize();
    const sql = state.calls.filter((call) => call.kind === 'exec').map((call) => call.sql).join('\
');
    expect(sql).toContain("INSERT INTO sync_queue (entity_type,entity_id,action,priority,payload_json,idempotency_key,status,retry_count,created_at,updated_at)");
    expect(sql).toContain("WHERE local_record.record_state IN ('LOCAL_ONLY','PENDING_SYNC')");
    expect(sql).toContain("NOT EXISTS (SELECT 1 FROM sync_queue queued");
    expect(sql).toContain("ORDER BY queue_id DESC LIMIT 1");
    expect(sql).toContain("WHEN 'CONFLICT' THEN 'CONFLICT'");
    expect(sql).toContain("WHEN 'REJECTED' THEN 'REJECTED'");
    expect(sql).toContain("PRAGMA user_version = 5");
    for (const type of ['FARM','FARMER_FARM','FARM_PLOT','CROP_CYCLE','PRODUCTION_RECORD']) {
      expect(sql).toContain(`'${type}'`);
    }
  });

  it('rebuilds legacy farmer constraints while preserving records and child references', async () => {
    state.legacyFarmerSchema = true;
    await db.initialize();
    const sql = state.calls.filter((call) => call.kind === 'exec').map((call) => call.sql).join('\n');
    expect(sql).toContain('PRAGMA foreign_keys = OFF');
    expect(sql).toContain('CREATE TABLE farmers_v2');
    expect(sql).toContain("NULLIF(qr_code_hash,'')");
    expect(sql).toContain('DROP TABLE farmers');
    expect(sql).toContain('ALTER TABLE farmers_v2 RENAME TO farmers');
    expect(sql).toContain('PRAGMA foreign_keys = ON');
  });

  it('creates the farm, relationship, plot-link, crop-cycle and production tables as local-only domain records', async () => {
    await db.initialize();
    const sql = state.calls.filter((call) => call.kind === 'exec').map((call) => call.sql).join('\n');
    for (const table of ['farms','farmer_farms','farm_plots','crop_cycles','production_records']) {
      expect(sql).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
    }
    expect(sql).toContain("DEFAULT 'LOCAL_ONLY'");
    expect(sql).toContain('idx_farm_plots_active_plot');
  });

  it('enqueues farm-domain inserts atomically and excludes local-only metadata from payloads', async () => {
    await db.query('crop_cycles').insert({
      cycle_id: 'cycle-1', farm_id: 'farm-1', crop_name: 'Coffee', status: 'PLANNED',
      record_state: 'LOCAL_ONLY', version: 1,
    });
    const writes = state.calls.filter((call) => call.kind === 'run');
    expect(writes).toHaveLength(4);
    expect(writes[0].sql).toContain('INSERT INTO "crop_cycles"');
    expect(writes[1].sql).toContain('UPDATE "crop_cycles" SET record_state');
    expect(writes[2].sql).toContain('INSERT INTO sync_queue');
    expect(writes[2].params[0]).toBe('CROP_CYCLE');
    expect(JSON.parse(writes[2].params[3])).not.toHaveProperty('record_state');
    expect(writes[3].sql).toContain('INSERT INTO audit_log');
  });

  it('restores the server snapshot and rejects the incoming queue item atomically', async () => {
    const result = await db.restoreKeptServerConflict({
      queueId: 51, conflictId: 'conflict-51', entityType: 'FARM', entityId: 'farm-51',
      snapshot: { farm_id: 'farm-51', farm_name: 'Server farm', locality: 'Server locality', version: 7, created_at: '2026-01-01', updated_at: '2026-02-01', organization_id: 'must-not-copy' },
    });
    expect(result).toEqual({ queueResolved: true, entityRestored: true, laterOperationsPreserved: false, version: 7 });
    expect(state.database.withExclusiveTransactionAsync).toHaveBeenCalledTimes(1);
    const writes = state.calls.filter(call => call.kind === 'run');
    expect(writes[0].params).toContain('server_version_restored');
    expect(writes[1].sql).toContain('UPDATE "farms" SET');
    expect(writes[1].sql).not.toContain('organization_id');
    expect(writes[1].params).toContain('Server farm');
    expect(writes[1].params).toContain('SYNCED');
    expect(writes[2].params).toContain('SERVER_VERSION_RESTORED');
  });

  it('preserves later local edits instead of restoring over them after Keep server', async () => {
    state.hasLaterUnresolvedQueueOperation = true;
    const result = await db.restoreKeptServerConflict({
      queueId: 52, conflictId: 'conflict-52', entityType: 'FARM', entityId: 'farm-52',
      snapshot: { farm_id: 'farm-52', farm_name: 'Server farm', version: 3 },
    });
    expect(result).toEqual({ queueResolved: true, entityRestored: false, laterOperationsPreserved: true });
    const writes = state.calls.filter(call => call.kind === 'run');
    expect(writes).toHaveLength(1);
    expect(writes[0].params).toContain('server_version_kept_later_local_edits_preserved');
  });

  it('rejects a server snapshot for a different entity before writing', async () => {
    await expect(db.restoreKeptServerConflict({
      queueId: 53, conflictId: 'conflict-53', entityType: 'FARM', entityId: 'farm-53',
      snapshot: { farm_id: 'farm-other', version: 2 },
    })).rejects.toThrow('server_conflict_snapshot_scope_invalid');
    expect(state.calls.filter(call => call.kind === 'run')).toHaveLength(0);
  });

  it('confirms a queue operation and reconciles its entity in the same SQLite transaction', async () => {
    const result = await db.confirmSyncOperation({
      queueId: 41, entityType: 'FARM', entityId: 'farm-41', version: 6,
    });

    expect(result).toEqual({ queueConfirmed: true, entityReconciled: true });
    expect(state.database.withExclusiveTransactionAsync).toHaveBeenCalledTimes(1);
    const writes = state.calls.filter((call) => call.kind === 'run');
    expect(writes).toHaveLength(2);
    expect(writes[0].sql).toContain('UPDATE "sync_queue" SET status');
    expect(writes[0].sql).toContain('AND entity_type = ? AND entity_id = ?');
    expect(writes[0].params).toEqual(['SYNCED', expect.any(String), 41, 'FARM', 'farm-41']);
    expect(writes[1].sql).toContain('UPDATE "farms" SET');
    expect(writes[1].sql).toContain('"record_state" = ?');
    expect(writes[1].params).toEqual(['SYNCED', 6, 'farm-41']);
    expect(state.calls.some((call) => call.kind === 'first' && call.sql.includes('FROM "sync_queue"'))).toBe(true);
  });

  it('does not confirm a queue row whose entity scope does not match', async () => {
    state.queueConfirmationChanges = 0;
    await expect(db.confirmSyncOperation({
      queueId: 43, entityType: 'FARM', entityId: 'different-farm',
    })).rejects.toThrow('sync_confirmation_queue_item_scope_mismatch');
    expect(state.calls.some((call) => call.kind === 'run' && call.sql.startsWith('UPDATE "farms" SET'))).toBe(false);
  });

  it('rolls back confirmation when the local entity row is missing', async () => {
    state.entityConfirmationChanges = 0;
    await expect(db.confirmSyncOperation({
      queueId: 44, entityType: 'FARM', entityId: 'missing-farm', version: 2,
    })).rejects.toThrow('sync_confirmation_local_entity_missing');
    expect(state.database.withExclusiveTransactionAsync).toHaveBeenCalledTimes(1);
  });

  it('keeps the entity pending when a newer operation remains queued', async () => {
    state.hasLaterUnresolvedQueueOperation = true;
    const result = await db.confirmSyncOperation({
      queueId: 42, entityType: 'FARM', entityId: 'farm-42', version: 3,
    });

    expect(result).toEqual({ queueConfirmed: true, entityReconciled: false });
    const writes = state.calls.filter((call) => call.kind === 'run');
    expect(writes).toHaveLength(1);
    expect(writes[0].sql).toContain('UPDATE "sync_queue" SET status');
  });

  it('rejects an invalid or unsupported sync confirmation scope before writing', async () => {
    await expect(db.confirmSyncOperation({ queueId: 0, entityType: 'FARM', entityId: 'farm-1' })).rejects.toThrow('sync_confirmation_scope_required');
    await expect(db.confirmSyncOperation({ queueId: 1, entityType: 'UNKNOWN', entityId: 'x' })).rejects.toThrow('sync_confirmation_entity_unsupported');
    expect(state.calls.filter((call) => call.kind === 'run')).toHaveLength(0);
  });

  it('creates a farm and its farmer relationship atomically without claiming server sync', async () => {
    await db.createFarmWithRelationship(
      { farm_id: 'farm-1', farm_name: 'Coffee farm', locality: 'Kebele 04' },
      { relationship_id: 'rel-1', farmer_id: 'farmer-1', farm_id: 'farm-1', relationship_type: 'OPERATOR_MANAGER' },
    );
    expect(state.database.withExclusiveTransactionAsync).toHaveBeenCalledTimes(1);
    const writes = state.calls.filter((call) => call.kind === 'run');
    expect(writes).toHaveLength(6);
    expect(writes[0].sql).toContain('INSERT INTO "farms"');
    expect(writes[1].sql).toContain('INSERT INTO "farmer_farms"');
    expect(writes[2].sql).toContain('INSERT INTO sync_queue');
    expect(writes[2].params[0]).toBe('FARM');
    expect(writes[3].sql).toContain('INSERT INTO sync_queue');
    expect(writes[3].params[0]).toBe('FARMER_FARM');
    expect(writes[4].params).toContain('CREATE_LOCAL');
    expect(writes[5].params).toContain('CREATE_LOCAL');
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
    expect(writes.some((write) => write.sql.includes('SET record_state'))).toBe(false);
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
    expect(state.calls.find((call) => call.kind === 'first' && call.sql.includes('FROM mapping_drafts')).params).toEqual(['farmer-1:new', 'farmer-2']);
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
