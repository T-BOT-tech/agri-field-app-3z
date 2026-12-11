import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OfflineSyncManager } from './sync-manager';

function makeDb(input) {
  const items = Array.isArray(input) ? input : [input];
  const updates = [];
  const query = vi.fn((table) => ({
    find: vi.fn(async (where = {}) => table === 'sync_queue'
      ? items.filter(item => Object.entries(where).every(([key, value]) => item[key] === value))
      : []),
    update: vi.fn(async (where, values) => {
      updates.push({ table, where, values });
      if (table === 'sync_queue') {
        for (const item of items) {
          if (Object.entries(where).every(([key, value]) => item[key] === value)) Object.assign(item, values);
        }
      }
    }),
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
    global.fetch = vi.fn(async () => new Response(JSON.stringify({ status: 'SUCCESS', event_id: 'event-1', version: 1 }), { status: 200, headers: { 'Content-Type': 'application/json' } }));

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

  it('syncs farm-domain records through the shared entity mapping and updates record state only after confirmation', async () => {
    const item = { queue_id: 51, entity_type: 'FARM', entity_id: 'farm-51', payload_json: '{"farm_id":"farm-51","version":1}', priority: 1, retry_count: 0, status: 'PENDING', idempotency_key: 'farm-key-51' };
    const db = makeDb(item);
    global.fetch = vi.fn(async () => new Response(JSON.stringify({ status: 'SUCCESS', event_id: 'event-51', version: 2 }), { status: 200 }));
    const manager = new OfflineSyncManager(db, { getAuthToken: async () => 'jwt-token', getProjectId: async () => 'project-1' });
    await manager.runSyncCycle();
    expect(global.fetch.mock.calls[0][1].headers['X-Entity-Type']).toBe('FARM');
    expect(db.updates).toContainEqual(expect.objectContaining({ table: 'farms', where: { farm_id: 'farm-51' }, values: { record_state: 'SYNCED', version: 2 } }));
  });

  it('allows later operations after a Keep-server snapshot has been restored locally', async () => {
    const earlier = { queue_id: 79, entity_type: 'FARM', entity_id: 'farm-79', action: 'CREATE', payload_json: '{}', status: 'REJECTED', last_error: 'server_version_restored' };
    const later = { queue_id: 80, entity_type: 'FARM', entity_id: 'farm-79', action: 'UPDATE', payload_json: '{}', status: 'PENDING' };
    const db = makeDb([earlier, later]);
    const manager = new OfflineSyncManager(db);
    await expect(manager._hasUnresolvedDependencies(later)).resolves.toBe(false);
  });

  it('blocks a later entity update until the earlier create is confirmed', async () => {
    const create = { queue_id: 80, entity_type: 'FARM', entity_id: 'farm-80', action: 'CREATE', payload_json: '{"farm_id":"farm-80","version":1}', priority: 3, retry_count: 0, status: 'PENDING', idempotency_key: 'farm-create-80' };
    const update = { queue_id: 81, entity_type: 'FARM', entity_id: 'farm-80', action: 'UPDATE', payload_json: '{"farm_id":"farm-80","version":2}', priority: 1, retry_count: 0, status: 'PENDING', idempotency_key: 'farm-update-80' };
    const db = makeDb([create, update]);
    const manager = new OfflineSyncManager(db);
    await expect(manager._hasUnresolvedDependencies(update)).resolves.toBe(true);
    create.status = 'SYNCED';
    await expect(manager._hasUnresolvedDependencies(update)).resolves.toBe(false);
  });

  it.each(['CONFLICT', 'REJECTED', 'FAILED'])('keeps a later edit blocked and records its terminal predecessor (%s)', async (terminalStatus) => {
    const earlier = { queue_id: 85, entity_type: 'FARM', entity_id: 'farm-85', action: 'CREATE', payload_json: '{"farm_id":"farm-85","version":1}', priority: 3, retry_count: 0, status: terminalStatus, idempotency_key: 'farm-first-85' };
    const later = { queue_id: 86, entity_type: 'FARM', entity_id: 'farm-85', action: 'UPDATE', payload_json: '{"farm_id":"farm-85","version":2}', priority: 1, retry_count: 0, status: 'PENDING', idempotency_key: 'farm-next-85' };
    const db = makeDb([earlier, later]);
    global.fetch = vi.fn();
    const manager = new OfflineSyncManager(db);

    await manager.runSyncCycle();

    expect(global.fetch).not.toHaveBeenCalled();
    expect(earlier.status).toBe(terminalStatus);
    expect(later.status).toBe('PENDING');
    expect(later.last_error).toBe(`blocked_by_${terminalStatus.toLowerCase()}:85`);
    expect(db.updates).toContainEqual(expect.objectContaining({
      table: 'sync_queue',
      where: { queue_id: 86 },
      values: expect.objectContaining({ last_error: `blocked_by_${terminalStatus.toLowerCase()}:85` }),
    }));
  });

  it('clears the predecessor-block reason when the earlier operation is resolved', async () => {
    const earlier = { queue_id: 87, entity_type: 'FARM', entity_id: 'farm-87', action: 'CREATE', payload_json: '{"farm_id":"farm-87","version":1}', priority: 3, retry_count: 0, status: 'CONFLICT', idempotency_key: 'farm-first-87' };
    const later = { queue_id: 88, entity_type: 'FARM', entity_id: 'farm-87', action: 'UPDATE', payload_json: '{"farm_id":"farm-87","version":2}', priority: 1, retry_count: 0, status: 'PENDING', last_error: 'blocked_by_conflict:87', idempotency_key: 'farm-next-87' };
    const db = makeDb([earlier, later]);
    global.fetch = vi.fn(async () => new Response(JSON.stringify({ status: 'SUCCESS', version: 3 }), { status: 200 }));
    const manager = new OfflineSyncManager(db, { getAuthToken: async () => 'jwt-token', getProjectId: async () => 'project-1' });

    await manager.runSyncCycle();
    expect(global.fetch).not.toHaveBeenCalled();
    earlier.status = 'SYNCED';

    await manager.runSyncCycle();

    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(later.status).toBe('SYNCED');
    expect(db.updates).toContainEqual(expect.objectContaining({
      table: 'sync_queue',
      where: { queue_id: 88 },
      values: expect.objectContaining({ status: 'PROCESSING', last_error: null }),
    }));
  });

  it('does not mark a create synced locally while a newer update is pending, then applies the final server version', async () => {
    const create = { queue_id: 90, entity_type: 'FARM', entity_id: 'farm-90', action: 'CREATE', payload_json: '{"farm_id":"farm-90","version":1,"farm_name":"Initial"}', priority: 3, retry_count: 0, status: 'PENDING', idempotency_key: 'farm-create-90' };
    const update = { queue_id: 91, entity_type: 'FARM', entity_id: 'farm-90', action: 'UPDATE', payload_json: '{"farm_id":"farm-90","version":2,"farm_name":"Revised"}', priority: 1, retry_count: 0, status: 'PENDING', idempotency_key: 'farm-update-90' };
    const db = makeDb([create, update]);
    global.fetch = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 'SUCCESS', version: 1 }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 'SUCCESS', version: 2 }), { status: 200 }));
    const manager = new OfflineSyncManager(db, { getAuthToken: async () => 'jwt-token', getProjectId: async () => 'project-1' });

    await manager.runSyncCycle();

    // The higher-priority update is encountered first but remains blocked.
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toMatchObject({ version: 1, farm_name: 'Initial' });
    expect(create.status).toBe('SYNCED');
    expect(update.status).toBe('PENDING');

    await manager.runSyncCycle();

    expect(global.fetch).toHaveBeenCalledTimes(2);
    expect(JSON.parse(global.fetch.mock.calls[1][1].body)).toMatchObject({ version: 2, farm_name: 'Revised' });
    expect(create.status).toBe('SYNCED');
    expect(update.status).toBe('SYNCED');
    const localFarmUpdates = db.updates.filter(entry => entry.table === 'farms');
    expect(localFarmUpdates).toEqual([
      expect.objectContaining({ values: { record_state: 'SYNCED', version: 2 } }),
    ]);
  });

  it('delegates successful server confirmation to the atomic SQLite transaction', async () => {
    const item = { queue_id: 52, entity_type: 'FARM', entity_id: 'farm-52', payload_json: '{"farm_id":"farm-52","version":1}', priority: 1, retry_count: 0, status: 'PENDING', idempotency_key: 'farm-key-52' };
    const db = makeDb(item);
    db.confirmSyncOperation = vi.fn(async () => ({ queueConfirmed: true, entityReconciled: true }));
    global.fetch = vi.fn(async () => new Response(JSON.stringify({ status: 'SUCCESS', version: 4 }), { status: 200 }));
    const manager = new OfflineSyncManager(db, { getAuthToken: async () => 'jwt-token', getProjectId: async () => 'project-1' });

    await manager.runSyncCycle();

    expect(db.confirmSyncOperation).toHaveBeenCalledWith({
      queueId: 52, entityType: 'FARM', entityId: 'farm-52', version: 4,
    });
    expect(db.updates.filter(update => update.table === 'sync_queue' && update.values.status === 'SYNCED')).toHaveLength(0);
  });

  it('allows prerequisites that have no local queue history', async () => {
    const relationship = { queue_id: 104, entity_type: 'FARMER_FARM', entity_id: 'relationship-104', payload_json: '{"farmer_id":"farmer-from-server","farm_id":"farm-from-server"}', priority: 1, retry_count: 0, status: 'PENDING', idempotency_key: 'relationship-104' };
    const db = makeDb(relationship);
    const manager = new OfflineSyncManager(db);
    await expect(manager._hasUnresolvedDependencies(relationship)).resolves.toBe(false);
  });

  it('surfaces a failed prerequisite on a dependent operation without sending it', async () => {
    const farmer = { queue_id: 101, entity_type: 'FARMER', entity_id: 'farmer-101', status: 'SYNCED' };
    const farm = { queue_id: 102, entity_type: 'FARM', entity_id: 'farm-101', status: 'FAILED' };
    const relationship = { queue_id: 103, entity_type: 'FARMER_FARM', entity_id: 'relationship-101', payload_json: '{"farmer_id":"farmer-101","farm_id":"farm-101"}', priority: 1, retry_count: 0, status: 'PENDING', idempotency_key: 'relationship-101' };
    const db = makeDb([farmer, farm, relationship]);
    global.fetch = vi.fn();
    const manager = new OfflineSyncManager(db);

    await manager.runSyncCycle();

    expect(global.fetch).not.toHaveBeenCalled();
    expect(relationship.status).toBe('PENDING');
    expect(relationship.last_error).toBe('blocked_by_dependency_failed:FARM:farm-101:102');
  });

  it('holds dependent farmer-farm sync until both farmer and farm prerequisites are confirmed', async () => {
    const queued = [
      { entity_type: 'FARMER', entity_id: 'farmer-1', status: 'PENDING' },
      { entity_type: 'FARM', entity_id: 'farm-1', status: 'SYNCED' },
    ];
    const db = { query: vi.fn((table) => ({ find: vi.fn(async (where = {}) => queued.filter(row => Object.entries(where).every(([key,value]) => row[key] === value))) })) };
    const manager = new OfflineSyncManager(db);
    const item = { entity_type: 'FARMER_FARM', payload_json: '{"farmer_id":"farmer-1","farm_id":"farm-1"}' };
    await expect(manager._hasUnresolvedDependencies(item)).resolves.toBe(true);
    queued[0].status = 'SYNCED';
    await expect(manager._hasUnresolvedDependencies(item)).resolves.toBe(false);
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
    global.fetch = vi.fn(async () => new Response(JSON.stringify({ status: 'SUCCESS', event_id: 'event-1', version: 1 }), { status: 200, headers: { 'Content-Type': 'application/json' } }));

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
      values: expect.objectContaining({ status: 'CONFLICT', last_error: 'conflict:conflict-123' }),
    }));
  });

  it('keeps HTTP 202 RECEIVED separate from confirmed synchronization', async () => {
    const item = { queue_id: 11, entity_type: 'FARMER', entity_id: 'farmer-11', payload_json: '{}', priority: 1, retry_count: 0, status: 'PENDING', idempotency_key: 'sync-key-11' };
    const db = makeDb(item);
    global.fetch = vi.fn(async () => new Response(JSON.stringify({ status: 'RECEIVED', event_id: 'event-11' }), { status: 202 }));
    const manager = new OfflineSyncManager(db, { getAuthToken: async () => 'jwt-token', getProjectId: async () => 'project-1' });
    await manager.runSyncCycle();
    expect(db.updates).toContainEqual(expect.objectContaining({ table: 'sync_queue', values: expect.objectContaining({ status: 'RECEIVED', last_error: 'event:event-11' }) }));
    expect(db.updates.some(update => update.table === 'farmers' && update.values.sync_status === 'SYNCED')).toBe(false);
  });

  it('persists server REJECTED responses without marking the local entity synced', async () => {
    const item = { queue_id: 12, entity_type: 'FARMER', entity_id: 'farmer-12', payload_json: '{}', priority: 1, retry_count: 0, status: 'PENDING', idempotency_key: 'sync-key-12' };
    const db = makeDb(item);
    global.fetch = vi.fn(async () => new Response(JSON.stringify({ status: 'REJECTED', reason: 'reference_not_found' }), { status: 422 }));
    const manager = new OfflineSyncManager(db, { getAuthToken: async () => 'jwt-token', getProjectId: async () => 'project-1' });
    await manager.runSyncCycle();
    expect(db.updates).toContainEqual(expect.objectContaining({ table: 'sync_queue', values: expect.objectContaining({ status: 'REJECTED', last_error: 'reference_not_found' }) }));
    expect(db.updates.some(update => update.table === 'farmers' && update.values.sync_status === 'SYNCED')).toBe(false);
  });

  it('does not treat an unrecognized successful HTTP response as applied', async () => {
    const item = { queue_id: 13, entity_type: 'FARMER', entity_id: 'farmer-13', payload_json: '{}', priority: 1, retry_count: 0, status: 'PENDING', idempotency_key: 'sync-key-13' };
    const db = makeDb(item);
    global.fetch = vi.fn(async () => new Response('{}', { status: 200 }));
    const manager = new OfflineSyncManager(db, { getAuthToken: async () => 'jwt-token', getProjectId: async () => 'project-1' });
    await manager.runSyncCycle();
    expect(db.updates).toContainEqual(expect.objectContaining({ table: 'sync_queue', values: expect.objectContaining({ status: 'PENDING', retry_count: 1, last_error: 'sync_response_unconfirmed' }) }));
    expect(db.updates.some(update => update.table === 'farmers' && update.values.sync_status === 'SYNCED')).toBe(false);
  });

  it('recovers PROCESSING rows after an app interruption and retries with the same idempotency key', async () => {
    const item = { queue_id: 21, entity_type: 'FARMER', entity_id: 'farmer-21', payload_json: '{}', priority: 1, retry_count: 0, status: 'PROCESSING', idempotency_key: 'stable-key-21', updated_at: '2026-12-01T00:00:00.000Z' };
    const db = makeDb(item);
    global.fetch = vi.fn(async () => new Response(JSON.stringify({ status: 'SUCCESS', event_id: 'event-21' }), { status: 200 }));
    const manager = new OfflineSyncManager(db, { getAuthToken: async () => 'jwt-token', getProjectId: async () => 'project-1' });
    await manager.runSyncCycle();
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch.mock.calls[0][1].headers['Idempotency-Key']).toBe('stable-key-21');
    expect(db.updates).toContainEqual(expect.objectContaining({ values: expect.objectContaining({ status: 'PENDING', last_error: 'recovered_after_interruption' }) }));
    expect(item.status).toBe('SYNCED');
  });

  it('does not reclaim a recently PROCESSING row that may belong to an active sync cycle', async () => {
    const item = { queue_id: 24, entity_type: 'FARMER', entity_id: 'farmer-24', payload_json: '{}', priority: 1, retry_count: 0, status: 'PROCESSING', idempotency_key: 'stable-key-24', updated_at: new Date().toISOString() };
    const db = makeDb(item);
    global.fetch = vi.fn();
    const manager = new OfflineSyncManager(db, { getAuthToken: async () => 'jwt-token', getProjectId: async () => 'project-1', processingRecoveryAfterMs: 120_000 });
    await manager.runSyncCycle();
    expect(global.fetch).not.toHaveBeenCalled();
    expect(item.status).toBe('PROCESSING');
  });

  it('replays stale RECEIVED events with the original idempotency key', async () => {
    const item = { queue_id: 22, entity_type: 'PLOT', entity_id: 'plot-22', payload_json: '{}', priority: 1, retry_count: 0, status: 'RECEIVED', idempotency_key: 'stable-key-22', last_error: 'event:event-22', updated_at: '2026-11-30T00:00:00.000Z' };
    const db = makeDb(item);
    global.fetch = vi.fn(async () => new Response(JSON.stringify({ status: 'SUCCESS', event_id: 'event-22', version: 2 }), { status: 200 }));
    const manager = new OfflineSyncManager(db, { getAuthToken: async () => 'jwt-token', getProjectId: async () => 'project-1', receivedRetryAfterMs: 1000 });
    await manager.runSyncCycle();
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch.mock.calls[0][1].headers['Idempotency-Key']).toBe('stable-key-22');
    expect(item.status).toBe('SYNCED');
  });

  it('does not replay a recently received event before the reconciliation delay', async () => {
    const item = { queue_id: 23, entity_type: 'FARMER', entity_id: 'farmer-23', payload_json: '{}', priority: 1, retry_count: 0, status: 'RECEIVED', idempotency_key: 'stable-key-23', last_error: 'event:event-23', updated_at: new Date().toISOString() };
    const db = makeDb(item);
    global.fetch = vi.fn();
    const manager = new OfflineSyncManager(db, { getAuthToken: async () => 'jwt-token', getProjectId: async () => 'project-1', receivedRetryAfterMs: 60_000 });
    await manager.runSyncCycle();
    expect(global.fetch).not.toHaveBeenCalled();
    expect(item.status).toBe('RECEIVED');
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
  
  it('persists the server-owned version returned by a successful sync', async () => {
    const item = { queue_id: 31, entity_type: 'FARMER', entity_id: 'farmer-31', payload_json: '{"farmer_id":"farmer-31","version":1}', priority: 1, retry_count: 0, status: 'PENDING', idempotency_key: 'stable-version-31' };
    const db = makeDb(item);
    global.fetch = vi.fn(async () => new Response(JSON.stringify({ status: 'SUCCESS', event_id: 'event-31', version: 7 }), { status: 200 }));
    const manager = new OfflineSyncManager(db, { getAuthToken: async () => 'jwt-token', getProjectId: async () => 'project-1' });

    await manager.runSyncCycle();

    expect(db.updates).toContainEqual(expect.objectContaining({
      table: 'farmers',
      where: { farmer_id: 'farmer-31' },
      values: { sync_status: 'SYNCED', version: 7 },
    }));
  });

  it('does not persist a malformed server version', async () => {
    const item = { queue_id: 32, entity_type: 'FARMER', entity_id: 'farmer-32', payload_json: '{}', priority: 1, retry_count: 0, status: 'PENDING', idempotency_key: 'stable-version-32' };
    const db = makeDb(item);
    global.fetch = vi.fn(async () => new Response(JSON.stringify({ status: 'SUCCESS', event_id: 'event-32', version: '8' }), { status: 200 }));
    const manager = new OfflineSyncManager(db, { getAuthToken: async () => 'jwt-token', getProjectId: async () => 'project-1' });

    await manager.runSyncCycle();

    expect(db.updates).toContainEqual(expect.objectContaining({
      table: 'farmers',
      where: { farmer_id: 'farmer-32' },
      values: { sync_status: 'SYNCED' },
    }));
  });
});


describe('sync manager shutdown', () => {
  it('waits for an active sync cycle before allowing a database scope switch', async () => {
    const manager = new OfflineSyncManager({});
    manager._isSyncing = true;
    let completed = false;
    const waiting = manager.stopAndWait().then(() => { completed = true; });
    await Promise.resolve();
    expect(completed).toBe(false);
    const waiters = manager._idleWaiters.splice(0);
    manager._isSyncing = false;
    waiters.forEach(resolve => resolve());
    await waiting;
    expect(completed).toBe(true);
  });

  it('cancels scheduled retries when background sync is stopped', () => {
    const manager = new OfflineSyncManager({});
    const timer = setTimeout(() => {}, 60000);
    manager._retryTimers.add(timer);
    manager.stopBackgroundSync();
    expect(manager._retryTimers.size).toBe(0);
  });
});


describe('sync manager shutdown race protection', () => {
  it('does not start a queued sync cycle after shutdown begins', async () => {
    const manager = new OfflineSyncManager({ query: vi.fn() });
    manager.stopBackgroundSync();
    await manager.runSyncCycle();
    expect(manager.db.query).not.toHaveBeenCalled();
  });

  it('re-enables sync only when the next authenticated workspace starts', () => {
    const manager = new OfflineSyncManager({ query: vi.fn() });
    // This test verifies lifecycle flags, not database recovery. Prevent the
    // fire-and-forget startup cycle from running against an incomplete DB mock.
    vi.spyOn(manager, 'runSyncCycle').mockResolvedValue();
    manager.stopBackgroundSync();
    expect(manager._stopping).toBe(true);
    manager.startBackgroundSync();
    expect(manager._stopping).toBe(false);
    manager.stopBackgroundSync();
  });
});


describe('offline queue authentication recovery and relationship dependencies', () => {
  it('keeps local work pending when authentication expires and resumes with the same idempotency key', async () => {
    const item = { queue_id: 61, entity_type: 'FARM', entity_id: 'farm-61', payload_json: '{"farm_id":"farm-61","version":1}', priority: 1, retry_count: 0, status: 'PENDING', idempotency_key: 'farm-stable-61' };
    const db = makeDb(item);
    let token = null;
    global.fetch = vi.fn(async () => new Response(JSON.stringify({ status: 'SUCCESS', version: 2 }), { status: 200 }));
    const onAuthRequired = vi.fn();
    const manager = new OfflineSyncManager(db, { getAuthToken: async () => token, getProjectId: async () => 'project-1', onAuthRequired });

    await manager.runSyncCycle();
    expect(global.fetch).not.toHaveBeenCalled();
    expect(item.status).toBe('PENDING');
    expect(item.last_error).toBe('missing_auth_token');
    expect(db.updates).toContainEqual(expect.objectContaining({ table: 'farms', values: { record_state: 'PENDING_SYNC' } }));
    expect(onAuthRequired).toHaveBeenCalledTimes(1);

    token = 'restored-token';
    await manager.runSyncCycle();
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch.mock.calls[0][1].headers['Idempotency-Key']).toBe('farm-stable-61');
    expect(item.status).toBe('SYNCED');
  });

  it('defers an HTTP 401 without exhausting retries or marking the local record failed', async () => {
    const item = { queue_id: 62, entity_type: 'FARM', entity_id: 'farm-62', payload_json: '{}', priority: 1, retry_count: 5, status: 'PENDING', idempotency_key: 'farm-stable-62' };
    const db = makeDb(item);
    global.fetch = vi.fn(async () => new Response('{}', { status: 401 }));
    const manager = new OfflineSyncManager(db, { getAuthToken: async () => 'expired-token', getProjectId: async () => 'project-1' });
    await manager.runSyncCycle();
    expect(item.status).toBe('PENDING');
    expect(item.retry_count).toBe(5);
    expect(db.updates).toContainEqual(expect.objectContaining({ table: 'farms', values: { record_state: 'PENDING_SYNC' } }));
  });

  it('ignores ended historical farm-plot links when checking an active link dependency', async () => {
    const rows = [
      { entity_type: 'FARM_PLOT', entity_id: 'old-link', status: 'REJECTED', payload_json: '{"farm_id":"farm-1","plot_id":"plot-1","valid_to":"2026-10-01"}' },
      { entity_type: 'FARM_PLOT', entity_id: 'active-link', status: 'SYNCED', payload_json: '{"farm_id":"farm-1","plot_id":"plot-1","valid_to":null}' },
    ];
    const db = { query: vi.fn(table => ({ find: vi.fn(async where => rows.filter(row => Object.entries(where).every(([key,value]) => row[key] === value))) })) };
    const manager = new OfflineSyncManager(db);
    await expect(manager._hasUnresolvedDependencies({ entity_type: 'CROP_CYCLE', payload_json: '{"farm_id":"farm-1","plot_id":"plot-1"}' })).resolves.toBe(false);
  });

  it('holds a crop cycle while its active farm-plot link remains unsynced', async () => {
    const rows = [
      { entity_type: 'FARM_PLOT', entity_id: 'active-link', status: 'PENDING', payload_json: '{"farm_id":"farm-1","plot_id":"plot-1","valid_to":null}' },
    ];
    const db = { query: vi.fn(table => ({ find: vi.fn(async where => rows.filter(row => Object.entries(where).every(([key,value]) => row[key] === value))) })) };
    const manager = new OfflineSyncManager(db);
    await expect(manager._hasUnresolvedDependencies({ entity_type: 'CROP_CYCLE', payload_json: '{"farm_id":"farm-1","plot_id":"plot-1"}' })).resolves.toBe(true);
  });
});


describe('farm-domain server conflict and rejection states', () => {
  it('marks a farm record as CONFLICT when the server rejects a stale version', async () => {
    const item = { queue_id: 71, entity_type: 'FARM', entity_id: 'farm-71', payload_json: '{"farm_id":"farm-71","version":2}', priority: 1, retry_count: 0, status: 'PENDING', idempotency_key: 'farm-conflict-71' };
    const db = makeDb(item);
    global.fetch = vi.fn(async () => new Response(JSON.stringify({ status: 'CONFLICT', conflict_id: 'conflict-71', server_version: 3 }), { status: 409 }));
    const onConflict = vi.fn();
    const manager = new OfflineSyncManager(db, { getAuthToken: async () => 'jwt-token', getProjectId: async () => 'project-1', onConflict });
    await manager.runSyncCycle();
    expect(db.updates).toContainEqual(expect.objectContaining({ table: 'sync_queue', values: expect.objectContaining({ status: 'CONFLICT', last_error: 'conflict:conflict-71' }) }));
    expect(db.updates).toContainEqual(expect.objectContaining({ table: 'farms', where: { farm_id: 'farm-71' }, values: { record_state: 'CONFLICT' } }));
    expect(onConflict).toHaveBeenCalledWith(expect.objectContaining({ conflictId: 'conflict-71' }));
  });

  it('marks a farm record as REJECTED without claiming it synchronized', async () => {
    const prerequisite = { queue_id: 71, entity_type: 'FARM', entity_id: 'farm-72', payload_json: '{"farm_id":"farm-72","version":1}', status: 'SYNCED' };
    const item = { queue_id: 72, entity_type: 'PRODUCTION_RECORD', entity_id: 'production-72', payload_json: '{"production_id":"production-72","farm_id":"farm-72","version":1}', priority: 1, retry_count: 0, status: 'PENDING', idempotency_key: 'production-reject-72' };
    const db = makeDb([prerequisite, item]);
    global.fetch = vi.fn(async () => new Response(JSON.stringify({ status: 'REJECTED', reason: 'invalid_reporting_period' }), { status: 422 }));
    const manager = new OfflineSyncManager(db, { getAuthToken: async () => 'jwt-token', getProjectId: async () => 'project-1' });
    await manager.runSyncCycle();
    expect(db.updates).toContainEqual(expect.objectContaining({ table: 'sync_queue', values: expect.objectContaining({ status: 'REJECTED', last_error: 'invalid_reporting_period' }) }));
    expect(db.updates).toContainEqual(expect.objectContaining({ table: 'production_records', where: { production_id: 'production-72' }, values: { record_state: 'REJECTED' } }));
    expect(db.updates.some(update => update.table === 'production_records' && update.values.record_state === 'SYNCED')).toBe(false);
  });
});
