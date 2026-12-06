import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  DatabaseSync: process.getBuiltinModule('node:sqlite').DatabaseSync,
  currentDatabase: null,
}));

vi.mock('expo-sqlite', () => {
  const createAdapter = (database) => ({
    execAsync: async (sql) => database.exec(sql),
    getAllAsync: async (sql, ...params) => database.prepare(sql).all(...params).map((row) => ({ ...row })),
    getFirstAsync: async (sql, ...params) => {
      const row = database.prepare(sql).get(...params);
      return row ? { ...row } : null;
    },
    runAsync: async (sql, ...params) => {
      const result = database.prepare(sql).run(...params);
      return { changes: Number(result.changes), lastInsertRowId: Number(result.lastInsertRowid) };
    },
    withExclusiveTransactionAsync: async (callback) => {
      database.exec('BEGIN EXCLUSIVE');
      try {
        const result = await callback(createAdapter(database));
        database.exec('COMMIT');
        return result;
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
    closeAsync: async () => database.close(),
  });

  return {
    openDatabaseAsync: vi.fn(async () => {
      state.currentDatabase = new state.DatabaseSync(':memory:');
      return createAdapter(state.currentDatabase);
    }),
    __getTestDatabase: () => state.currentDatabase,
  };
});

import { __getTestDatabase } from 'expo-sqlite';
import { db } from './database.js';

describe('plot save transaction against a real SQLite engine', () => {
  beforeEach(async () => {
    await db.close();
    await db.setScope('sqlite-integration-user', 'sqlite-integration-project');
    await db.initialize();
    await db.query('farmers').insert({
      farmer_id: 'farmer-integration-1',
      first_name: 'Test',
      last_name: 'Farmer',
      village_name: 'Test village',
      qr_code_hash: 'qr-integration-1',
      sync_status: 'PENDING',
      created_at: '2026-12-06T00:00:00.000Z',
      updated_at: '2026-12-06T00:00:00.000Z',
    });
    await db.saveMappingDraft('draft-integration-1', 'farmer-integration-1', null, {
      coordinates: [[38.7, 9.0], [38.71, 9.01], [38.72, 9.02]],
      status: 'PAUSED',
    });
  });

  afterEach(async () => {
    await db.close();
  });

  it('rolls back the plot insert and sync event while retaining the mapping draft when sync enqueue fails', async () => {
    const sqlite = __getTestDatabase();
    sqlite.exec(`
      CREATE TRIGGER reject_plot_sync
      BEFORE INSERT ON sync_queue
      WHEN NEW.entity_type = 'PLOT'
      BEGIN
        SELECT RAISE(ABORT, 'forced_plot_sync_failure');
      END;
    `);

    await expect(db.savePlotAndDeleteMappingDraft({
      plot_id: 'plot-integration-1',
      farmer_id: 'farmer-integration-1',
      area_hectares: 1.5,
      geometry_type: 'Polygon',
      geojson_data: JSON.stringify({ type: 'Polygon', coordinates: [] }),
      eudr_deforestation_risk: 'UNKNOWN',
      sync_status: 'PENDING',
      version: 1,
      created_at: '2026-12-06T00:00:00.000Z',
      updated_at: '2026-12-06T00:00:00.000Z',
    }, 'draft-integration-1', 'farmer-integration-1')).rejects.toThrow('forced_plot_sync_failure');

    const plotCount = sqlite.prepare('SELECT COUNT(*) AS count FROM plots').get().count;
    const plotSyncCount = sqlite.prepare("SELECT COUNT(*) AS count FROM sync_queue WHERE entity_type = 'PLOT'").get().count;
    const draftCount = sqlite.prepare('SELECT COUNT(*) AS count FROM mapping_drafts WHERE draft_id = ?').get('draft-integration-1').count;

    expect(Number(plotCount)).toBe(0);
    expect(Number(plotSyncCount)).toBe(0);
    expect(Number(draftCount)).toBe(1);
  });
});
