import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ calls: [], opened: 0, hasVersion: false, database: null }));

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
        return { farmer_id: 'farmer-1', first_name: 'A', last_name: 'B', version: 1 };
      }),
      runAsync: vi.fn(async (sql, ...params) => {
        state.calls.push({ kind: 'run', sql, params });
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
    await db.setScope('user-1', 'project-1');
  });

  afterEach(async () => {
    await db.close();
  });

  it('creates the six application tables and adds version columns to existing installs', async () => {
    await db.initialize();

    const createStatements = state.calls.filter((call) => call.kind === 'exec' && call.sql.startsWith('CREATE TABLE'));
    const versionMigrations = state.calls.filter((call) => call.kind === 'exec' && call.sql.includes('ADD COLUMN version'));
    expect(createStatements).toHaveLength(6);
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
