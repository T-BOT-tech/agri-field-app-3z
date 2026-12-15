import { beforeEach, describe, expect, it, vi } from 'vitest';
import { webcrypto } from 'node:crypto';

globalThis.crypto ||= webcrypto;

vi.mock('./session', () => ({
  getAuthToken: vi.fn(async () => 'jwt-token'),
  getProjectId: vi.fn(async () => 'project-1'),
  getDeviceId: vi.fn(async () => 'device-1'),
}));

import { attachUploadedSurveyEvidence, captureAndUploadEvidence, createEvidenceMetadata, enqueueEvidence, processEvidenceQueue } from './field-workflow';
import { parseSurveyEvidenceManifest } from '@agri-field/shared';

describe('field evidence workflow', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('creates tenant-scoped evidence metadata and uploads bytes', async () => {
    const calls = [];
    global.fetch = vi.fn(async (url, options) => {
      calls.push({ url, options });
      if (String(url).endsWith('/api/v1/evidence')) return new Response(JSON.stringify({ evidence_id: 'ev-1', status: 'PENDING' }), { status: 201 });
      return new Response(JSON.stringify({ evidence_id: 'ev-1', content_hash: 'a'.repeat(64) }), { status: 201 });
    });
    const bytes = new Uint8Array([1, 2, 3]);
    const result = await captureAndUploadEvidence({ entityType: 'PLOT', entityId: 'plot-1', evidenceType: 'PHOTO', contentHash: 'a'.repeat(64), bytes, contentType: 'image/jpeg', fileName: 'plot.jpg' }, { EXPO_PUBLIC_API_URL: 'https://api.example' });
    expect(result.evidence_id).toBe('ev-1');
    expect(calls).toHaveLength(2);
    expect(calls[0].options.headers.get('Authorization')).toBe('Bearer jwt-token');
    expect(calls[0].options.headers.get('X-Project-ID')).toBe('project-1');
    expect(calls[0].options.headers.get('X-Device-ID')).toBe('device-1');
    expect(calls[1].options.headers.get('Content-Length')).toBe('3');
    expect(calls[1].options.headers.get('X-Content-SHA256')).toBe('a'.repeat(64));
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
      if (String(url).endsWith('/api/v1/evidence')) return new Response(JSON.stringify({ evidence_id: queued.evidence_id, entity_type: 'PLOT', entity_id: 'plot-1', content_hash: 'a'.repeat(64), status: 'PENDING' }), { status: 201 });
      return new Response(JSON.stringify({ evidence_id: queued.evidence_id, content_hash: 'a'.repeat(64) }), { status: 201 });
    });
    const result = await processEvidenceQueue(db, { EXPO_PUBLIC_API_URL: 'https://api.example' }, { readBytes: async () => new Uint8Array([1, 2, 3]) });
    expect(result.uploaded).toBe(1);
    expect(rows.get(queued.evidence_id).status).toBe('UPLOADED');
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('attaches an uploaded survey photo to the manifest and refreshes its v2 proof', async () => {
    const survey = {
      survey_id: 'survey-1', farmer_id: 'farmer-1', plot_id: null, agent_id: 'agent-1',
      schema_id: 'schema-1', schema_version: 1, estimated_yield_kg: 10,
      actual_harvest_kg: null, pest_infestation_level: null, survey_duration_seconds: 30,
      form_data_json: '{}', confidence_rating: 'HIGH', photo_manifest_json: null,
      gps_latitude: null, gps_longitude: null, gps_accuracy_meters: null,
      merkle_proof_hash: 'old-proof', sync_status: 'SYNCED',
    };
    const evidence = {
      evidence_id: 'ev-survey-photo', entity_type: 'SURVEY', entity_id: 'survey-1',
      evidence_type: 'PHOTO', content_hash: 'b'.repeat(64), status: 'UPLOADING',
    };
    const updates = [];
    const db = { query: (table) => ({
      findOne: async () => table === 'surveys' ? survey : null,
      find: async ({ status }) => table === 'evidence_queue' && status === 'UPLOADED' ? [] : [],
      update: async (where, patch) => {
        updates.push({ table, where, patch });
        if (table === 'surveys') Object.assign(survey, patch);
      },
    }) };

    const result = await attachUploadedSurveyEvidence(db, evidence);
    expect(result.attached).toBe(true);
    expect(parseSurveyEvidenceManifest(survey.photo_manifest_json)).toEqual({
      ok: true,
      manifest: { version: 1, items: [{ evidence_id: 'ev-survey-photo', content_hash: 'b'.repeat(64) }] },
      items: [{ evidence_id: 'ev-survey-photo', content_hash: 'b'.repeat(64) }],
    });
    expect(survey.merkle_proof_hash).toMatch(/^v2:[a-f0-9]{64}$/);
    expect(survey.sync_status).toBe('PENDING');
    expect(updates).toHaveLength(1);
    expect(updates[0].table).toBe('surveys');
  });

  it('does not duplicate a survey evidence reference when an upload retry is reconciled', async () => {
    const manifest = JSON.stringify({ version: 1, items: [{ evidence_id: 'ev-repeat', content_hash: 'c'.repeat(64) }] });
    const survey = {
      survey_id: 'survey-2', farmer_id: 'farmer-2', plot_id: null, agent_id: 'agent-2',
      schema_id: 'schema-1', schema_version: 1, estimated_yield_kg: 0,
      actual_harvest_kg: null, pest_infestation_level: null, survey_duration_seconds: 10,
      form_data_json: '{}', confidence_rating: 'HIGH', photo_manifest_json: manifest,
      gps_latitude: null, gps_longitude: null, gps_accuracy_meters: null,
      merkle_proof_hash: 'v2:' + 'd'.repeat(64), sync_status: 'PENDING',
    };
    const evidence = { evidence_id: 'ev-repeat', entity_type: 'SURVEY', entity_id: 'survey-2', evidence_type: 'PHOTO', content_hash: 'c'.repeat(64) };
    let updates = 0;
    const db = { query: (table) => ({
      findOne: async () => table === 'surveys' ? survey : null,
      find: async () => [],
      update: async (_where, patch) => { if (table === 'surveys') { updates += 1; Object.assign(survey, patch); } },
    }) };
    const result = await attachUploadedSurveyEvidence(db, evidence);
    expect(result).toEqual({ attached: false, unchanged: true });
    expect(updates).toBe(0);
  });

  it('reconciles an already-uploaded survey photo and attaches it without a second binary upload', async () => {
    const item = {
      evidence_id: 'ev-recovered-survey-photo', entity_type: 'SURVEY', entity_id: 'survey-recovered',
      evidence_type: 'PHOTO', local_uri: 'file:///photo.jpg', content_hash: 'e'.repeat(64),
      content_length: 4, content_type: 'image/jpeg', captured_at: '2026-12-01T10:00:00.000Z',
      latitude: null, longitude: null, accuracy_meters: null, metadata_json: '{}', file_name: 'photo.jpg',
      status: 'PENDING', retry_count: 0,
    };
    const survey = {
      survey_id: 'survey-recovered', farmer_id: 'farmer-1', plot_id: null, agent_id: 'agent-1',
      schema_id: 'schema-1', schema_version: 1, estimated_yield_kg: 5, actual_harvest_kg: null,
      pest_infestation_level: null, survey_duration_seconds: 20, form_data_json: '{}',
      confidence_rating: 'HIGH', photo_manifest_json: null, gps_latitude: null, gps_longitude: null,
      gps_accuracy_meters: null, merkle_proof_hash: 'old-proof', sync_status: 'PENDING',
    };
    const queue = new Map([[item.evidence_id, item]]);
    const db = { query: (table) => ({
      find: async ({ status }) => table === 'evidence_queue' ? [...queue.values()].filter(row => row.status === status) : [],
      findOne: async () => table === 'surveys' ? survey : null,
      insert: async row => queue.set(row.evidence_id, row),
      update: async (where, patch) => {
        if (table === 'evidence_queue') Object.assign(queue.get(where.evidence_id), patch);
        if (table === 'surveys') Object.assign(survey, patch);
      },
    }) };
    global.fetch = vi.fn(async () => new Response(JSON.stringify({
      evidence_id: item.evidence_id, entity_type: 'SURVEY', entity_id: 'survey-recovered', content_hash: item.content_hash, content_length: item.content_length, uploaded_at: '2026-12-01T10:05:00.000Z', status: 'PENDING',
    }), { status: 200 }));
    const readBytes = vi.fn();

    const result = await processEvidenceQueue(db, { EXPO_PUBLIC_API_URL: 'https://api.example' }, { readBytes });

    expect(result.uploaded).toBe(1);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(readBytes).not.toHaveBeenCalled();
    expect(queue.get(item.evidence_id).status).toBe('UPLOADED');
    expect(parseSurveyEvidenceManifest(survey.photo_manifest_json).items).toEqual([
      { evidence_id: item.evidence_id, content_hash: item.content_hash },
    ]);
    expect(survey.merkle_proof_hash).toMatch(/^v2:[a-f0-9]{64}$/);
  });

  it('does not treat an evidence provenance conflict as a successful metadata retry', async () => {
    global.fetch = vi.fn(async () => new Response(JSON.stringify({ error: 'evidence_id_conflict' }), { status: 409 }));
    await expect(createEvidenceMetadata({
      entityType: 'PLOT',
      entityId: 'plot-2',
      evidenceType: 'PHOTO',
      evidenceId: 'ev-shared',
      contentHash: 'a'.repeat(64),
      fileName: 'plot.jpg',
    }, { EXPO_PUBLIC_API_URL: 'https://api.example' })).rejects.toThrow('evidence_metadata_failed_409');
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
  it('does not mark evidence uploaded when server metadata provenance differs', async () => {
    const rows = new Map();
    const db = { query: () => ({
      findOne: async ({ evidence_id }) => rows.get(evidence_id) || null,
      find: async ({ status }) => [...rows.values()].filter(row => row.status === status),
      insert: async row => rows.set(row.evidence_id, row),
      update: async ({ evidence_id }, patch) => rows.set(evidence_id, { ...rows.get(evidence_id), ...patch }),
    }) };
    const queued = await enqueueEvidence(db, { entityType: 'PLOT', entityId: 'plot-1', evidenceType: 'PHOTO', localUri: 'file:///plot.jpg', contentHash: 'f'.repeat(64), contentLength: 3 });
    global.fetch = vi.fn(async () => new Response(JSON.stringify({
      evidence_id: queued.evidence_id, entity_type: 'PLOT', entity_id: 'different-plot',
      content_hash: queued.content_hash, status: 'PENDING',
    }), { status: 200 }));
    const result = await processEvidenceQueue(db, { EXPO_PUBLIC_API_URL: 'https://api.example' }, { readBytes: vi.fn() });
    expect(result.uploaded).toBe(0);
    expect(rows.get(queued.evidence_id).status).toBe('PENDING');
    expect(rows.get(queued.evidence_id).last_error).toBe('evidence_server_provenance_mismatch');
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('does not mark evidence uploaded when the upload confirmation hash differs', async () => {
    const rows = new Map();
    const db = { query: () => ({
      findOne: async ({ evidence_id }) => rows.get(evidence_id) || null,
      find: async ({ status }) => [...rows.values()].filter(row => row.status === status),
      insert: async row => rows.set(row.evidence_id, row),
      update: async ({ evidence_id }, patch) => rows.set(evidence_id, { ...rows.get(evidence_id), ...patch }),
    }) };
    const queued = await enqueueEvidence(db, { entityType: 'PLOT', entityId: 'plot-1', evidenceType: 'PHOTO', localUri: 'file:///plot.jpg', contentHash: '9'.repeat(64), contentLength: 3 });
    global.fetch = vi.fn(async (url) => {
      if (String(url).endsWith('/api/v1/evidence')) return new Response(JSON.stringify({
        evidence_id: queued.evidence_id, entity_type: 'PLOT', entity_id: 'plot-1',
        content_hash: queued.content_hash, status: 'PENDING',
      }), { status: 201 });
      return new Response(JSON.stringify({ evidence_id: queued.evidence_id, content_hash: '0'.repeat(64) }), { status: 201 });
    });
    const result = await processEvidenceQueue(db, { EXPO_PUBLIC_API_URL: 'https://api.example' }, { readBytes: async () => new Uint8Array([1, 2, 3]) });
    expect(result.uploaded).toBe(0);
    expect(rows.get(queued.evidence_id).status).toBe('PENDING');
    expect(rows.get(queued.evidence_id).last_error).toBe('evidence_server_upload_confirmation_invalid');
  });

});
