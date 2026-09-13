// src/core/sync-manager.js
// Authenticated offline sync with stable idempotency keys, tenant/project context,
// conflict preservation, and exponential backoff.

import { idFieldForEntity, tableForEntity } from '@agri-field/shared';

const MAX_RETRIES = 6;
const BASE_DELAY_MS = 2000;
const MAX_DELAY_MS = 5 * 60 * 1000;

function legacyIdempotencyKey(queueId) {
  return `legacy-sync-${queueId}`;
}

export class OfflineSyncManager {
  constructor(
    db,
    {
      pollIntervalMs = 15000,
      getAuthToken,
      getProjectId,
      getDeviceId,
      onAuthRequired,
      onConflict,
    } = {}
  ) {
    this.db = db;
    this.pollIntervalMs = pollIntervalMs;
    this.getAuthToken = getAuthToken;
    this.getProjectId = getProjectId;
    this.getDeviceId = getDeviceId;
    this.onAuthRequired = onAuthRequired;
    this.onConflict = onConflict;
    this._timer = null;
    this._isSyncing = false;
  }

  startBackgroundSync() {
    if (this._timer) return;
    this._timer = setInterval(() => this.runSyncCycle(), this.pollIntervalMs);
    this.runSyncCycle();
  }

  stopBackgroundSync() {
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
  }

  async runSyncCycle() {
    if (this._isSyncing) return;
    this._isSyncing = true;
    try {
      const pending = await this.db.query('sync_queue').find({ status: 'PENDING' });
      const ordered = pending.sort((a, b) => a.priority - b.priority);
      for (const item of ordered) await this._processItem(item);
    } catch (err) {
      console.error('[SyncManager] cycle failed', err);
    } finally {
      this._isSyncing = false;
    }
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
    if (!item.idempotency_key) {
      await this.db.query('sync_queue').update(
        { queue_id: item.queue_id },
        { idempotency_key: idempotencyKey, updated_at: new Date().toISOString() }
      );
    }

    await this.db.query('sync_queue').update(
      { queue_id: item.queue_id },
      { status: 'PROCESSING', updated_at: new Date().toISOString() }
    );

    try {
      const context = await this._getContext();
      const endpoint = this.db.syncEndpoint || process.env.SYNC_URL;
      if (!endpoint) throw new Error('sync_endpoint_missing');

      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${context.token}`,
        'X-Entity-Type': item.entity_type,
        'X-Project-ID': context.projectId,
        'Idempotency-Key': idempotencyKey,
      };
      if (context.deviceId) headers['X-Device-ID'] = context.deviceId;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: item.payload_json,
      });

      if (res.status === 401 || res.status === 403) {
        await this._markFailed(item.queue_id, `auth_required_${res.status}`);
        if (this.onAuthRequired) await this.onAuthRequired(res.status);
        return;
      }

      if (res.status === 409) {
        const details = await this._safeJson(res);
        const conflictId = details?.conflict_id || details?.conflictId || null;
        await this._markFailed(
          item.queue_id,
          conflictId ? `conflict:${conflictId}` : 'conflict:409'
        );
        if (this.onConflict) await this.onConflict({ item, conflictId, details });
        return;
      }

      if (!res.ok) throw new Error(`sync_failed_${res.status}`);

      await this.db.query('sync_queue').update(
        { queue_id: item.queue_id },
        { status: 'SYNCED', updated_at: new Date().toISOString(), last_error: null }
      );
      await this.db.query(this._tableForEntity(item.entity_type)).update(
        { [this._idFieldForEntity(item.entity_type)]: item.entity_id },
        { sync_status: 'SYNCED' }
      );
    } catch (err) {
      const message = String(err?.message || err);
      if (err instanceof SyncAuthError) {
        await this._markFailed(item.queue_id, message);
        if (this.onAuthRequired) await this.onAuthRequired(0);
        return;
      }

      const delay = Math.min(BASE_DELAY_MS * 2 ** item.retry_count, MAX_DELAY_MS);
      await this.db.query('sync_queue').update(
        { queue_id: item.queue_id },
        {
          status: 'PENDING',
          retry_count: item.retry_count + 1,
          last_error: message,
          updated_at: new Date().toISOString(),
        }
      );
      setTimeout(() => this.runSyncCycle(), delay);
    }
  }

  async _safeJson(res) {
    try {
      return await res.json();
    } catch {
      return null;
    }
  }

  async _markFailed(queueId, error) {
    await this.db.query('sync_queue').update(
      { queue_id: queueId },
      { status: 'FAILED', last_error: error, updated_at: new Date().toISOString() }
    );
  }

  _tableForEntity(entityType) {
    return tableForEntity(entityType);
  }

  _idFieldForEntity(entityType) {
    return idFieldForEntity(entityType);
  }
}

export class SyncAuthError extends Error {
  constructor(message) {
    super(message);
    this.name = 'SyncAuthError';
  }
}
