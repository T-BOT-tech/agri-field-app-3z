// src/core/sync-manager.js
// Authenticated offline sync with stable idempotency keys, tenant/project context,
// conflict preservation, exponential backoff, and optional durable binary evidence retry.

import { idFieldForEntity, tableForEntity } from '@agri-field/shared';
import { getSyncEndpoint } from './api-config';

const MAX_RETRIES = 6;
const BASE_DELAY_MS = 2000;
const MAX_DELAY_MS = 5 * 60 * 1000;
const RECEIVED_RETRY_AFTER_MS = 60 * 1000;
const PROCESSING_RECOVERY_AFTER_MS = 2 * 60 * 1000;
const ENTITY_ORDER = { FARMER: 0, FARM: 1, PLOT: 2, FARMER_FARM: 3, FARM_PLOT: 4, CROP_CYCLE: 5, PRODUCTION_RECORD: 6, SURVEY: 7, SCHEMA: 8, MEDIA: 9 };
const DEPENDENCIES = { FARMER_FARM: p => [['FARMER',p.farmer_id],['FARM',p.farm_id]], FARM_PLOT: p => [['FARM',p.farm_id],['PLOT',p.plot_id]], CROP_CYCLE: p => [['FARM',p.farm_id],...(p.plot_id ? [['FARM_PLOT',`${p.farm_id}:${p.plot_id}`]] : [])], PRODUCTION_RECORD: p => [['FARM',p.farm_id],...(p.cycle_id ? [['CROP_CYCLE',p.cycle_id]] : []),...(p.plot_id ? [['FARM_PLOT',`${p.farm_id}:${p.plot_id}`]] : [])] };

function isResolvedQueueOperation(operation) {
  return operation?.status === 'SYNCED' ||
    (operation?.status === 'REJECTED' && operation?.last_error === 'server_version_restored');
}

function legacyIdempotencyKey(queueId) { return `legacy-sync-${queueId}`; }

export class OfflineSyncManager {
  constructor(db, { pollIntervalMs = 15000, receivedRetryAfterMs = RECEIVED_RETRY_AFTER_MS, processingRecoveryAfterMs = PROCESSING_RECOVERY_AFTER_MS, getAuthToken, getProjectId, getDeviceId, onAuthRequired, onConflict, processEvidenceQueue: evidenceQueueProcessor = null } = {}) {
    this.db = db;
    this.pollIntervalMs = pollIntervalMs;
    this.receivedRetryAfterMs = receivedRetryAfterMs;
    this.processingRecoveryAfterMs = processingRecoveryAfterMs;
    this.getAuthToken = getAuthToken;
    this.getProjectId = getProjectId;
    this.getDeviceId = getDeviceId;
    this.onAuthRequired = onAuthRequired;
    this.onConflict = onConflict;
    this.evidenceQueueProcessor = evidenceQueueProcessor;
    this._timer = null;
    this._backgroundEnabled = false;
    this._stopping = false;
    this._isSyncing = false;
    this._authBlocked = false;
    this._retryTimers = new Set();
    this._idleWaiters = [];
  }

  startBackgroundSync() {
    this._stopping = false;
    this._backgroundEnabled = true;
    if (this._timer) return;
    this._timer = setInterval(() => this.runSyncCycle(), this.pollIntervalMs);
    this.runSyncCycle();
  }

  stopBackgroundSync() {
    this._stopping = true;
    this._backgroundEnabled = false;
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
    for (const timer of this._retryTimers) clearTimeout(timer);
    this._retryTimers.clear();
  }

  async stopAndWait() {
    this.stopBackgroundSync();
    if (!this._isSyncing) return;
    await new Promise(resolve => this._idleWaiters.push(resolve));
  }

  async runSyncCycle() {
    if (this._stopping || this._isSyncing) return;
    this._isSyncing = true;
    this._authBlocked = false;
    try {
      await this.recoverInterruptedQueue();
      const pending = await this.db.query('sync_queue').find({ status: 'PENDING' });
      for (const item of pending.sort((a,b) => a.priority-b.priority || (ENTITY_ORDER[a.entity_type] ?? 99)-(ENTITY_ORDER[b.entity_type] ?? 99) || a.queue_id-b.queue_id)) {
        const earlierOperation = await this._getEarlierUnresolvedEntityOperation(item);
        if (earlierOperation) {
          await this._recordTerminalOperationBlock(item, earlierOperation);
          continue;
        }
        const dependencyBlocker = await this._getUnresolvedDependency(item);
        if (dependencyBlocker) {
          await this._recordDependencyBlock(item, dependencyBlocker);
          continue;
        }
        await this._processItem(item);
        if (this._authBlocked) break;
      }
      if (this.evidenceQueueProcessor) await this.evidenceQueueProcessor(this.db, process.env);
    } catch (err) {
      console.error('[SyncManager] cycle failed', err);
    } finally {
      this._isSyncing = false;
      const waiters = this._idleWaiters.splice(0);
      for (const resolve of waiters) resolve();
    }
  }

  async recoverInterruptedQueue(now = Date.now()) {
    const processing = await this.db.query('sync_queue').find({ status: 'PROCESSING' });
    const received = await this.db.query('sync_queue').find({ status: 'RECEIVED' });
    for (const item of processing) {
      const updatedAt = Date.parse(item.updated_at || item.created_at || '');
      if (Number.isFinite(updatedAt) && now - updatedAt < this.processingRecoveryAfterMs) continue;
      await this.db.query('sync_queue').update(
        { queue_id: item.queue_id },
        { status: 'PENDING', last_error: 'recovered_after_interruption', updated_at: new Date(now).toISOString() },
      );
    }
    for (const item of received) {
      const updatedAt = Date.parse(item.updated_at || item.created_at || '');
      if (!Number.isFinite(updatedAt) || now - updatedAt < this.receivedRetryAfterMs) continue;
      await this.db.query('sync_queue').update(
        { queue_id: item.queue_id },
        { status: 'PENDING', last_error: item.last_error || 'received_replay_due', updated_at: new Date(now).toISOString() },
      );
    }
    return {
      processingRecovered: processing.filter(item => {
        const updatedAt = Date.parse(item.updated_at || item.created_at || '');
        return !Number.isFinite(updatedAt) || now - updatedAt >= this.processingRecoveryAfterMs;
      }).length,
      receivedRequeued: received.filter(item => {
        const updatedAt = Date.parse(item.updated_at || item.created_at || '');
        return !Number.isFinite(updatedAt) || now - updatedAt >= this.receivedRetryAfterMs;
      }).length,
    };
  }

  async _getContext() {
    const token = this.getAuthToken ? await this.getAuthToken() : null;
    const projectId = this.getProjectId ? await this.getProjectId() : null;
    const deviceId = this.getDeviceId ? await this.getDeviceId() : null;
    if (!token) throw new SyncAuthError('missing_auth_token');
    if (!projectId) throw new SyncAuthError('missing_project_id');
    return { token, projectId, deviceId };
  }

  async _processItem(item) {
    if (item.retry_count >= MAX_RETRIES) {
      await this._markFailed(item.queue_id, 'max_retries_exceeded');
      return;
    }
    const idempotencyKey = item.idempotency_key || legacyIdempotencyKey(item.queue_id);
    if (!item.idempotency_key) await this.db.query('sync_queue').update({ queue_id: item.queue_id }, { idempotency_key: idempotencyKey, updated_at: new Date().toISOString() });
    await this.db.query('sync_queue').update({ queue_id: item.queue_id }, { status: 'PROCESSING', last_error: null, updated_at: new Date().toISOString() });
    try {
      const context = await this._getContext();
      const endpoint = this.db.syncEndpoint || getSyncEndpoint();
      if (!endpoint) throw new Error('sync_endpoint_missing');
      const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${context.token}`, 'X-Entity-Type': item.entity_type, 'X-Project-ID': context.projectId, 'Idempotency-Key': idempotencyKey };
      if (context.deviceId) headers['X-Device-ID'] = context.deviceId;
      const res = await fetch(endpoint, { method: 'POST', headers, body: item.payload_json });
      const details = await this._safeJson(res);
      if (res.status === 401 || res.status === 403) { await this._deferForAuthentication(item, `auth_required_${res.status}`, res.status); return; }
      if (details?.status === 'CONFLICT' || (res.status === 409 && details?.conflict_id)) {
        const conflictId = details?.conflict_id || details?.conflictId || null;
        await this.db.query('sync_queue').update({ queue_id: item.queue_id }, { status: 'CONFLICT', last_error: conflictId ? `conflict:${conflictId}` : 'conflict:409', updated_at: new Date().toISOString() });
        await this._markLocalDomainState(item, 'CONFLICT');
        if (this.onConflict) await this.onConflict({ item, conflictId, details });
        return;
      }
      if (details?.status === 'REJECTED' || res.status === 400 || res.status === 422) {
        const reason = details?.reason || `sync_rejected_${res.status}`;
        await this.db.query('sync_queue').update({ queue_id: item.queue_id }, { status: 'REJECTED', last_error: reason, updated_at: new Date().toISOString() });
        await this._markLocalDomainState(item, 'REJECTED');
        return;
      }
      if (details?.status === 'RECEIVED' || res.status === 202) {
        await this.db.query('sync_queue').update({ queue_id: item.queue_id }, { status: 'RECEIVED', last_error: details?.event_id ? `event:${details.event_id}` : 'server_received_not_applied', updated_at: new Date().toISOString() });
        return;
      }
      if (!res.ok) throw new Error(`sync_failed_${res.status}`);
      if (details?.status !== 'SUCCESS' && details?.status !== 'APPLIED') throw new Error('sync_response_unconfirmed');
      if (typeof this.db.confirmSyncOperation === 'function') {
        // Queue confirmation and local entity reconciliation share one SQLite transaction.
        await this.db.confirmSyncOperation({
          queueId: item.queue_id,
          entityType: item.entity_type,
          entityId: item.entity_id,
          version: details.version,
        });
      } else {
        // Compatibility for lightweight test adapters and non-SQLite implementations.
        await this.db.query('sync_queue').update({ queue_id: item.queue_id }, { status: 'SYNCED', updated_at: new Date().toISOString(), last_error: null });
        if (!(await this._hasLaterUnresolvedEntityOperation(item))) {
          const localDomain = ['FARM','FARMER_FARM','FARM_PLOT','CROP_CYCLE','PRODUCTION_RECORD'].includes(item.entity_type);
          const entityChanges = localDomain ? { record_state: 'SYNCED' } : { sync_status: 'SYNCED' };
          if (Number.isSafeInteger(details.version) && details.version >= 1) entityChanges.version = details.version;
          await this.db.query(this._tableForEntity(item.entity_type)).update(
            { [this._idFieldForEntity(item.entity_type)]: item.entity_id },
            entityChanges,
          );
        }
      }
    } catch (err) {
      const message = String(err?.message || err);
      if (err instanceof SyncAuthError) { await this._deferForAuthentication(item, message, 0); return; }
      const delay = Math.min(BASE_DELAY_MS * 2 ** item.retry_count, MAX_DELAY_MS);
      await this.db.query('sync_queue').update({ queue_id: item.queue_id }, { status: 'PENDING', retry_count: item.retry_count + 1, last_error: message, updated_at: new Date().toISOString() });
      if (this._backgroundEnabled) {
        const retryTimer = setTimeout(() => {
          this._retryTimers.delete(retryTimer);
          this.runSyncCycle();
        }, delay);
        this._retryTimers.add(retryTimer);
      }
    }
  }

  async _hasUnresolvedDependencies(item) {
    if (await this._hasEarlierUnresolvedEntityOperation(item)) return true;
    return Boolean(await this._getUnresolvedDependency(item));
  }

  async _getUnresolvedDependency(item) {
    const factory = DEPENDENCIES[item.entity_type];
    if (!factory) return null;
    let payload;
    try { payload = JSON.parse(item.payload_json || '{}'); }
    catch { return { entityType: 'PAYLOAD', entityId: item.entity_id, status: 'INVALID' }; }

    for (const [type, id] of factory(payload)) {
      if (!id) return { entityType: type, entityId: 'missing-reference', status: 'MISSING' };
      const rows = await this.db.query('sync_queue').find({
        entity_type: type,
        ...(type === 'FARM_PLOT' ? {} : { entity_id: String(id) }),
      });
      const matching = type === 'FARM_PLOT'
        ? rows.filter(row => {
          try {
            const dependency = JSON.parse(row.payload_json || '{}');
            return `${dependency.farm_id}:${dependency.plot_id}` === String(id);
          } catch { return true; }
        })
        : rows;

      if (type === 'FARM_PLOT') {
        const active = matching.filter(row => {
          try { return JSON.parse(row.payload_json || '{}').valid_to == null; }
          catch { return true; }
        });
        if (!active.length) return { entityType: type, entityId: id, status: 'MISSING' };
        const unresolved = active.find(row => !isResolvedQueueOperation(row));
        if (unresolved) return { entityType: type, entityId: id, status: unresolved.status, queueId: unresolved.queue_id };
      } else {
        const unresolved = matching.find(row => !isResolvedQueueOperation(row));
        if (unresolved) return { entityType: type, entityId: id, status: unresolved.status, queueId: unresolved.queue_id };
      }
    }
    return null;
  }

  async _recordDependencyBlock(item, blocker) {
    const state = ['CONFLICT', 'REJECTED', 'FAILED'].includes(blocker.status)
      ? blocker.status.toLowerCase()
      : String(blocker.status || 'unknown').toLowerCase();
    const reason = `blocked_by_dependency_${state}:${blocker.entityType}:${blocker.entityId}${blocker.queueId ? `:${blocker.queueId}` : ''}`;
    if (item.last_error === reason) return;
    await this.db.query('sync_queue').update(
      { queue_id: item.queue_id },
      { last_error: reason, updated_at: new Date().toISOString() },
    );
  }
  async _getEarlierUnresolvedEntityOperation(item) {
    if (!Number.isSafeInteger(item.queue_id)) return null;
    const operations = await this.db.query('sync_queue').find({
      entity_type: item.entity_type,
      entity_id: String(item.entity_id),
    });
    return operations
      .filter(operation => operation.queue_id < item.queue_id && !isResolvedQueueOperation(operation))
      .sort((a, b) => a.queue_id - b.queue_id)[0] || null;
  }

  async _hasEarlierUnresolvedEntityOperation(item) {
    return Boolean(await this._getEarlierUnresolvedEntityOperation(item));
  }

  async _recordTerminalOperationBlock(item, blocker) {
    if (!['CONFLICT', 'REJECTED', 'FAILED'].includes(blocker.status)) return;
    const reason = `blocked_by_${blocker.status.toLowerCase()}:${blocker.queue_id}`;
    if (item.last_error === reason) return;
    await this.db.query('sync_queue').update(
      { queue_id: item.queue_id },
      { last_error: reason, updated_at: new Date().toISOString() },
    );
  }

  async _hasLaterUnresolvedEntityOperation(item) {
    const operations = await this.db.query('sync_queue').find({
      entity_type: item.entity_type,
      entity_id: String(item.entity_id),
    });
    return operations.some(operation =>
      operation.queue_id > item.queue_id && !isResolvedQueueOperation(operation)
    );
  }

  async _safeJson(res) { try { return await res.json(); } catch { return null; } }
  async _deferForAuthentication(item, error, status) {
    this._authBlocked = true;
    await this.db.query('sync_queue').update(
      { queue_id: item.queue_id },
      { status: 'PENDING', last_error: error, updated_at: new Date().toISOString() },
    );
    await this._markLocalDomainState(item, 'PENDING_SYNC');
    if (this.onAuthRequired) await this.onAuthRequired(status);
  }
  async _markFailed(queueId, error) {
    await this.db.query('sync_queue').update({ queue_id: queueId }, { status: 'FAILED', last_error: error, updated_at: new Date().toISOString() });
    const item = (await this.db.query('sync_queue').find({ queue_id: queueId }))[0];
    if (item) await this._markLocalDomainState(item, 'FAILED');
  }
  async _markLocalDomainState(item, state) {
    if (!['FARM','FARMER_FARM','FARM_PLOT','CROP_CYCLE','PRODUCTION_RECORD'].includes(item.entity_type)) return;
    await this.db.query(this._tableForEntity(item.entity_type)).update({ [this._idFieldForEntity(item.entity_type)]: item.entity_id }, { record_state: state });
  }
  _tableForEntity(entityType) { return tableForEntity(entityType); }
  _idFieldForEntity(entityType) { return idFieldForEntity(entityType); }
}

export class SyncAuthError extends Error { constructor(message) { super(message); this.name = 'SyncAuthError'; } }
