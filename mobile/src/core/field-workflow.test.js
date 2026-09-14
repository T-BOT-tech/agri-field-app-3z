import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./session', () => ({
  getAuthToken: vi.fn(async () => 'jwt-token'),
  getProjectId: vi.fn(async () => 'project-1'),
  getDeviceId: vi.fn(async () => 'device-1'),
}));

import { captureAndUploadEvidence, createEvidenceMetadata, enqueueEvidence, processEvidenceQueue } from './field-workflow';

describe('field evidence workflow', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('creates tenant-scoped evidence metadata and uploads bytes', async () => {
    const calls = [];
    global.fetch = vi.fn(async (url, options) => {
      calls.push({ url, options });
      if (String(url).endsWith('/api/v1/evidence')) return new Response(JSON.stringify({ evidence_id: 'ev-1', status: 'PENDING' }), { status: 201 });
      return new Response(JSON.stringify({ evidence_id: 'ev-1', content_hash: 'a'.repeat(64) }), { status: 201 });
    });
    const bytes = new Uint8Array([9, 1, 2, 3, 8]).subarray(1, 4);
    const result = await captureAndUploadEvidence({ entityType: 'PLOT', entityId: 'plot-1', evidenceType: 'PHOTO', contentHash: 'a'.repeat(64), bytes, contentType: 'image/jpeg', fileName: 'plot.jpg' }, { EXPO_PUBLIC_API_URL: 'https://api.example' });
    expect(result.evidence_id).toBe('ev-1');
    expect(calls).toHaveLength(2);
    expect(calls[0].options.headers.get('Authorization')).toBe('Bearer jwt-token');
    expect(calls[0].options.headers.get('X-Project-ID')).toBe('project-1');
    expect(calls[0].options.headers.get('X-Device-ID')).toBe('device-1');
    expect(calls[1].options.headers.get('Content-Length')).toBe('3');
    expect(calls[1].options.headers.get('X-Content-SHA256')).toBe('a'.repeat(64));
    expect(new Uint8Array(calls[1].options.body)).toEqual(new Uint8Array([1, 2, 3]));
  });

  it('persists evidence while offline and uploads the same ID after reconnect', async () => {
    const rows = new Map();
    const db = { query: (table) => {
      if (table !== 'evidence_queue') throw new Error(`unexpected_table_${table}`);
      return {
        findOne: async ({ evidence_id }) => rows.get(evidence_id) || null,
        find: async ({ status }) => [...rows.values()].filter((row) => row.status === status),
        insert: async (row) => rows.set(row.evidence_id, row),
        update: async ({ evidence_id }, patch) => rows.set(evidence_id, { ...rows.get(evidence_id), ...patch }),
      };
    }};
    const queued = await enqueueEvidence(db, { entityType: 'PLOT', entityId: 'plot-1', evidenceType: 'PHOTO', localUri: 'file:///plot.jpg', contentHash: 'a'.repeat(64), contentLength: 3, contentType: 'image/jpeg', fileName: 'plot.jpg' });
    expect(queued.status).toBe('PENDING');
    global.fetch = vi.fn(async (url) => {
      if (String(url).endsWith('/api/v1/evidence')) return new Response(JSON.stringify({ evidence_id: queued.evidence_id, status: 'PENDING' }), { status: 201 });
      return new Response(JSON.stringify({ evidence_id: queued.evidence_id }), { status: 201 });
    });
    const result = await processEvidenceQueue(db, { EXPO_PUBLIC_API_URL: 'https://api.example' }, { readBytes: async () => new Uint8Array([1, 2, 3]) });
    expect(result.uploaded).toBe(1);
    expect(rows.get(queued.evidence_id).status).toBe('UPLOADED');
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('is duplicate-safe for the same content hash', async () => {
    const rows = new Map();
    const db = { query: () => ({
      findOne: async ({ evidence_id }) => rows.get(evidence_id) || null,
      insert: async (row) => rows.set(row.evidence_id, row),
    }) };
    const input = { entityType: 'FARMER', entityId: 'farmer-1', evidenceType: 'PHOTO', localUri: 'file:///same.jpg', contentHash: 'B'.repeat(64), contentLength: 3, contentType: 'image/jpeg' };
    const first = await enqueueEvidence(db, input);
    const second = await enqueueEvidence(db, input);
    expect(first.evidence_id).toBe(second.evidence_id);
    expect(rows.size).toBe(1);
  });

  it('does not upload evidence without authentication or project context', async () => {
    const session = await import('./session');
    session.getAuthToken.mockResolvedValueOnce(null);
    global.fetch = vi.fn();
    const result = await processEvidenceQueue({ query: () => ({ find: vi.fn() }) });
    expect(result.deferred).toBe(true);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('fails closed when authentication is unavailable', async () => {
    const session = await import('./session');
    session.getAuthToken.mockResolvedValueOnce(null);
    global.fetch = vi.fn();
    await expect(createEvidenceMetadata({ entityType: 'PLOT', entityId: 'plot-1', evidenceType: 'PHOTO', contentHash: 'a'.repeat(64) }, { EXPO_PUBLIC_API_URL: 'https://api.example' })).rejects.toThrow('authentication_required');
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
