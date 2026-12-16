import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./session', () => ({
  getAuthToken: vi.fn(async () => 'jwt-token'),
  getProjectId: vi.fn(async () => 'project-1'),
  getDeviceId: vi.fn(async () => 'device-1'),
}));

import { enqueueEvidence, processEvidenceQueue, retryEvidenceUpload } from './field-workflow';

function makeDb(initialRows = []) {
  const rows = new Map(initialRows.map((row) => [row.evidence_id, { ...row }]));
  return { rows, query: (table) => {
    if (table !== 'evidence_queue') throw new Error(`unexpected_table_${table}`);
    return {
      findOne: async ({ evidence_id }) => rows.get(evidence_id) || null,
      find: async (where = {}) => [...rows.values()].filter((row) => Object.entries(where).every(([key, value]) => row[key] === value)),
      insert: async (row) => rows.set(row.evidence_id, { ...row }),
      update: async ({ evidence_id }, patch) => rows.set(evidence_id, { ...rows.get(evidence_id), ...patch }),
    };
  }};
}

function queuedRow(overrides = {}) {
  return { evidence_id: 'ev-test', entity_type: 'PLOT', entity_id: 'plot-1', evidence_type: 'PHOTO', local_uri: 'file:///plot.jpg', content_hash: 'a'.repeat(64), content_length: 3, content_type: 'image/jpeg', captured_at: null, latitude: null, longitude: null, accuracy_meters: null, metadata_json: '{}', file_name: 'plot.jpg', status: 'PENDING', retry_count: 0, last_error: null, ...overrides };
}

describe('evidence queue lifecycle', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('rejects the same evidence hash when it is already assigned to a different record', async () => {
    const hash = 'a'.repeat(64);
    const db = makeDb([queuedRow({ evidence_id: `ev_${hash}` })]);
    await expect(enqueueEvidence(db, {
      entityType: 'FARMER', entityId: 'farmer-2', evidenceType: 'PHOTO',
      localUri: 'file:///another.jpg', contentHash: hash, contentLength: 3,
    })).rejects.toThrow('evidence_content_already_assigned_to_different_record');
    expect(db.rows.size).toBe(1);
    expect(db.rows.get(`ev_${hash}`).entity_id).toBe('plot-1');
  });

  it('persists a deterministic pending record and returns the same record on duplicate enqueue', async () => {
    const db = makeDb();
    const input = { entityType: 'PLOT', entityId: 'plot-1', evidenceType: 'PHOTO', localUri: 'file:///plot.jpg', contentHash: 'A'.repeat(64), contentLength: 3, contentType: 'image/jpeg' };
    const first = await enqueueEvidence(db, input);
    const second = await enqueueEvidence(db, { ...input, contentHash: input.contentHash.toLowerCase() });
    expect(first.evidence_id).toBe(`ev_${input.contentHash.toLowerCase()}`);
    expect(second.evidence_id).toBe(first.evidence_id);
    expect(db.rows.size).toBe(1);
    expect(first.status).toBe('PENDING');
  });

  it('returns a failed upload to PENDING with an incremented retry count', async () => {
    const db = makeDb([queuedRow()]);
    global.fetch = vi.fn(async () => new Response('temporary failure', { status: 503 }));
    const result = await processEvidenceQueue(db, { EXPO_PUBLIC_API_URL: 'https://api.example' }, { readBytes: async () => new Uint8Array([1, 2, 3]) });
    const row = db.rows.get('ev-test');
    expect(result.uploaded).toBe(0);
    expect(row.status).toBe('PENDING');
    expect(row.retry_count).toBe(1);
    expect(row.last_error).toBe('evidence_metadata_failed_503');
  });

  it('marks an exhausted retry budget as FAILED rather than leaving it pending', async () => {
    const db = makeDb([queuedRow({ retry_count: 6 })]);
    global.fetch = vi.fn();
    const result = await processEvidenceQueue(db, { EXPO_PUBLIC_API_URL: 'https://api.example' }, { readBytes: async () => new Uint8Array([1, 2, 3]) });
    expect(result.uploaded).toBe(0);
    expect(global.fetch).not.toHaveBeenCalled();
    expect(db.rows.get('ev-test').status).toBe('FAILED');
    expect(db.rows.get('ev-test').last_error).toBe('evidence_retry_limit_reached');
  });

  it('reconciles a server-confirmed uploaded object without uploading it twice', async () => {
    const db = makeDb([queuedRow()]);
    global.fetch = vi.fn(async () => new Response(JSON.stringify({
      evidence_id: 'ev-test',
      entity_type: 'PLOT',
      entity_id: 'plot-1',
      content_hash: 'a'.repeat(64),
      content_length: 3,
      uploaded_at: '2026-12-01T12:00:00.000Z',
      status: 'PENDING',
    }), { status: 200 }));
    const readBytes = vi.fn(async () => new Uint8Array([1, 2, 3]));
    const result = await processEvidenceQueue(db, { EXPO_PUBLIC_API_URL: 'https://api.example' }, { readBytes });
    expect(result.uploaded).toBe(1);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(readBytes).not.toHaveBeenCalled();
    expect(db.rows.get('ev-test').status).toBe('UPLOADED');
  });

  it('defers the queue when authentication is missing', async () => {
    const session = await import('./session');
    session.getAuthToken.mockResolvedValueOnce(null);
    global.fetch = vi.fn();
    const db = makeDb([queuedRow()]);
    const result = await processEvidenceQueue(db);
    expect(result).toEqual({ uploaded: 0, deferred: true });
    expect(global.fetch).not.toHaveBeenCalled();
    expect(db.rows.get('ev-test').status).toBe('PENDING');
  });

  it('marks an item UPLOADED only after metadata and binary upload both succeed', async () => {
    const db = makeDb([queuedRow()]);
    const calls = [];
    global.fetch = vi.fn(async (url, options) => {
      calls.push({ url, options });
      if (options.method === 'POST') return new Response(JSON.stringify({
        evidence_id: 'ev-test', entity_type: 'PLOT', entity_id: 'plot-1',
        content_hash: 'a'.repeat(64), status: 'PENDING',
      }), { status: 201 });
      return new Response(JSON.stringify({ evidence_id: 'ev-test', content_hash: 'a'.repeat(64) }), { status: 201 });
    });
    const result = await processEvidenceQueue(db, { EXPO_PUBLIC_API_URL: 'https://api.example' }, { readBytes: async () => new Uint8Array([1, 2, 3]) });
    expect(result.uploaded).toBe(1);
    expect(calls).toHaveLength(2);
    expect(db.rows.get('ev-test').status).toBe('UPLOADED');
    expect(db.rows.get('ev-test').last_error).toBeNull();
  });

  it('retries cleanup of previously uploaded files after an interrupted cleanup', async () => {
    const localUri = `file:///app/documents/evidence/evidence-${'a'.repeat(64)}.bin`;
    const db = makeDb([queuedRow({ local_uri: localUri, status: 'UPLOADED' })]);
    const session = await import('./session');
    session.getAuthToken.mockResolvedValueOnce(null);
    const cleanupFile = vi.fn(async () => true);
    const result = await processEvidenceQueue(db, {}, { cleanupFile });
    expect(result.deferred).toBe(true);
    expect(cleanupFile).toHaveBeenCalledWith(localUri, 'a'.repeat(64));
    expect(db.rows.get('ev-test').status).toBe('UPLOADED');
  });

  it('deletes an app-owned local file only after the queue row is durably UPLOADED', async () => {
    const localUri = `file:///app/documents/evidence/evidence-${'a'.repeat(64)}.bin`;
    const db = makeDb([queuedRow({ local_uri: localUri })]);
    global.fetch = vi.fn(async (url, options) => {
      if (options.method === 'POST') return new Response(JSON.stringify({
        evidence_id: 'ev-test', entity_type: 'PLOT', entity_id: 'plot-1',
        content_hash: 'a'.repeat(64), status: 'PENDING',
      }), { status: 201 });
      return new Response(JSON.stringify({ evidence_id: 'ev-test', content_hash: 'a'.repeat(64) }), { status: 201 });
    });
    const cleanupFile = vi.fn(async () => true);
    const result = await processEvidenceQueue(db, { EXPO_PUBLIC_API_URL: 'https://api.example' }, {
      readBytes: async () => new Uint8Array([1, 2, 3]), cleanupFile,
    });
    expect(result.uploaded).toBe(1);
    expect(db.rows.get('ev-test').status).toBe('UPLOADED');
    expect(cleanupFile).toHaveBeenCalledWith(localUri, 'a'.repeat(64));
  });

  it('retains a shared local file while another queue row still depends on it', async () => {
    const localUri = `file:///app/documents/evidence/evidence-${'a'.repeat(64)}.bin`;
    const db = makeDb([
      queuedRow({ local_uri: localUri }),
      queuedRow({ evidence_id: 'ev-other', entity_id: 'plot-2', local_uri: localUri, status: 'FAILED' }),
    ]);
    global.fetch = vi.fn(async (url, options) => {
      if (options.method === 'POST') return new Response(JSON.stringify({
        evidence_id: 'ev-test', entity_type: 'PLOT', entity_id: 'plot-1',
        content_hash: 'a'.repeat(64), status: 'PENDING',
      }), { status: 201 });
      return new Response(JSON.stringify({ evidence_id: 'ev-test', content_hash: 'a'.repeat(64) }), { status: 201 });
    });
    const cleanupFile = vi.fn(async () => true);
    await processEvidenceQueue(db, { EXPO_PUBLIC_API_URL: 'https://api.example' }, {
      readBytes: async () => new Uint8Array([1, 2, 3]), cleanupFile,
    });
    expect(db.rows.get('ev-test').status).toBe('UPLOADED');
    expect(db.rows.get('ev-other').status).toBe('FAILED');
    expect(cleanupFile).not.toHaveBeenCalled();
  });

  it('keeps UPLOADED status when local cleanup itself fails', async () => {
    const localUri = `file:///app/documents/evidence/evidence-${'a'.repeat(64)}.bin`;
    const db = makeDb([queuedRow({ local_uri: localUri })]);
    global.fetch = vi.fn(async (url, options) => {
      if (options.method === 'POST') return new Response(JSON.stringify({
        evidence_id: 'ev-test', entity_type: 'PLOT', entity_id: 'plot-1',
        content_hash: 'a'.repeat(64), status: 'PENDING',
      }), { status: 201 });
      return new Response(JSON.stringify({ evidence_id: 'ev-test', content_hash: 'a'.repeat(64) }), { status: 201 });
    });
    const cleanupFile = vi.fn(async () => { throw new Error('filesystem_busy'); });
    const result = await processEvidenceQueue(db, { EXPO_PUBLIC_API_URL: 'https://api.example' }, {
      readBytes: async () => new Uint8Array([1, 2, 3]), cleanupFile,
    });
    expect(result.uploaded).toBe(1);
    expect(db.rows.get('ev-test').status).toBe('UPLOADED');
    expect(db.rows.get('ev-test').last_error).toBeNull();
  });


  it('marks an exhausted upload FAILED rather than leaving it pending', async () => {
    const db = makeDb([queuedRow({ retry_count: 6, last_error: 'temporary_failure' })]);
    global.fetch = vi.fn();
    await processEvidenceQueue(db, { EXPO_PUBLIC_API_URL: 'https://api.example' });
    expect(global.fetch).not.toHaveBeenCalled();
    expect(db.rows.get('ev-test').status).toBe('FAILED');
    expect(db.rows.get('ev-test').last_error).toBe('temporary_failure');
  });

  it('allows a failed upload to be manually requeued with a fresh retry budget', async () => {
    const db = makeDb([queuedRow({ status: 'FAILED', retry_count: 6, last_error: 'network_unavailable' })]);
    await expect(retryEvidenceUpload(db, 'ev-test')).resolves.toEqual({
      retried: true, evidence_id: 'ev-test', status: 'PENDING',
    });
    expect(db.rows.get('ev-test').retry_count).toBe(0);
    expect(db.rows.get('ev-test').last_error).toBeNull();
  });

  it('refuses manual retry for an item that is not failed', async () => {
    const db = makeDb([queuedRow()]);
    await expect(retryEvidenceUpload(db, 'ev-test')).rejects.toThrow('evidence_retry_item_not_failed');
  });

});
