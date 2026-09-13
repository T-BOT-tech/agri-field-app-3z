import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OfflineSyncManager } from './sync-manager';

function makeDb(item) {
  const updates = [];
  const query = vi.fn((table) => ({
    find: vi.fn(async () => table === 'sync_queue' ? [item] : []),
    update: vi.fn(async (where, values) => updates.push({ table, where, values })),
  }));
  return { query, syncEndpoint: 'https://worker.example/api/sync/ingest', updates };
}

describe('OfflineSyncManager', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('sends auth, project, device and stable idempotency headers', async () => {
    const item = {
      queue_id: 42,
      entity_type: 'FARMER',
      entity_id: 'farmer-1',
      payload_json: '{"farmer_id":"farmer-1"}',
      priority: 1,
      retry_count: 0,
      status: 'PENDING',
      idempotency_key: 'sync-key-42',
    };
    const db = makeDb(item);
    global.fetch = vi.fn(async () => new Response('{}', { status: 200 }));

    const manager = new OfflineSyncManager(db, {
      getAuthToken: async () => 'jwt-token',
      getProjectId: async () => 'project-1',
      getDeviceId: async () => 'device-1',
    });

    await manager.runSyncCycle();

    expect(global.fetch).toHaveBeenCalledWith(
      db.syncEndpoint,
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer jwt-token',
          'X-Entity-Type': 'FARMER',
          'X-Project-ID': 'project-1',
          'X-Device-ID': 'device-1',
          'Idempotency-Key': 'sync-key-42',
        }),
      })
    );
  });

  it('derives a stable key for a legacy queue row', async () => {
    const item = {
      queue_id: 7,
      entity_type: 'FARMER',
      entity_id: 'farmer-7',
      payload_json: '{}',
      priority: 1,
      retry_count: 0,
      status: 'PENDING',
    };
    const db = makeDb(item);
    global.fetch = vi.fn(async () => new Response('{}', { status: 200 }));

    const manager = new OfflineSyncManager(db, {
      getAuthToken: async () => 'jwt-token',
      getProjectId: async () => 'project-1',
    });

    await manager.runSyncCycle();

    expect(global.fetch.mock.calls[0][1].headers['Idempotency-Key']).toBe('legacy-sync-7');
    expect(db.updates).toContainEqual(expect.objectContaining({
      table: 'sync_queue',
      where: { queue_id: 7 },
      values: expect.objectContaining({ idempotency_key: 'legacy-sync-7' }),
    }));
  });

  it('does not retry 409 and exposes the durable conflict', async () => {
    const item = {
      queue_id: 9,
      entity_type: 'PLOT',
      entity_id: 'plot-9',
      payload_json: '{}',
      priority: 1,
      retry_count: 0,
      status: 'PENDING',
      idempotency_key: 'sync-key-9',
    };
    const db = makeDb(item);
    global.fetch = vi.fn(async () => new Response(
      JSON.stringify({ conflict_id: 'conflict-123' }),
      { status: 409, headers: { 'Content-Type': 'application/json' } }
    ));
    const onConflict = vi.fn();

    const manager = new OfflineSyncManager(db, {
      getAuthToken: async () => 'jwt-token',
      getProjectId: async () => 'project-1',
      onConflict,
    });

    await manager.runSyncCycle();

    expect(onConflict).toHaveBeenCalledWith(expect.objectContaining({
      conflictId: 'conflict-123',
    }));
    expect(db.updates).toContainEqual(expect.objectContaining({
      values: expect.objectContaining({ status: 'FAILED', last_error: 'conflict:conflict-123' }),
    }));
  });

  it('stops on missing auth context instead of sending an unauthenticated request', async () => {
    const item = {
      queue_id: 10,
      entity_type: 'FARMER',
      entity_id: 'farmer-10',
      payload_json: '{}',
      priority: 1,
      retry_count: 0,
      status: 'PENDING',
    };
    const db = makeDb(item);
    global.fetch = vi.fn();
    const onAuthRequired = vi.fn();

    const manager = new OfflineSyncManager(db, {
      getAuthToken: async () => null,
      getProjectId: async () => 'project-1',
      onAuthRequired,
    });

    await manager.runSyncCycle();

    expect(global.fetch).not.toHaveBeenCalled();
    expect(onAuthRequired).toHaveBeenCalled();
  });
});
