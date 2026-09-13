import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./session', () => ({
  getAuthToken: vi.fn(async () => 'jwt-token'),
  getProjectId: vi.fn(async () => 'project-1'),
  getDeviceId: vi.fn(async () => 'device-1'),
}));

import { captureAndUploadEvidence, createEvidenceMetadata } from './field-workflow';

describe('field evidence workflow', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('creates tenant-scoped evidence metadata and uploads bytes', async () => {
    const calls = [];
    global.fetch = vi.fn(async (url, options) => {
      calls.push({ url, options });
      if (String(url).endsWith('/api/v1/evidence')) {
        return new Response(JSON.stringify({ evidence_id: 'ev-1', status: 'PENDING' }), { status: 201 });
      }
      return new Response(JSON.stringify({ evidence_id: 'ev-1', content_hash: 'a'.repeat(64) }), { status: 201 });
    });

    const bytes = new Uint8Array([1, 2, 3]);
    const result = await captureAndUploadEvidence({
      entityType: 'PLOT',
      entityId: 'plot-1',
      evidenceType: 'PHOTO',
      contentHash: 'a'.repeat(64),
      bytes,
      contentType: 'image/jpeg',
      fileName: 'plot.jpg',
    }, { EXPO_PUBLIC_API_URL: 'https://api.example' });

    expect(result.evidence_id).toBe('ev-1');
    expect(calls).toHaveLength(2);
    expect(calls[0].options.headers.get('Authorization')).toBe('Bearer jwt-token');
    expect(calls[0].options.headers.get('X-Project-ID')).toBe('project-1');
    expect(calls[0].options.headers.get('X-Device-ID')).toBe('device-1');
    expect(calls[1].options.headers.get('Content-Length')).toBe('3');
    expect(calls[1].options.headers.get('X-Content-SHA256')).toBe('a'.repeat(64));
  });

  it('fails closed when authentication is unavailable', async () => {
    const session = await import('./session');
    session.getAuthToken.mockResolvedValueOnce(null);
    global.fetch = vi.fn();

    await expect(createEvidenceMetadata({
      entityType: 'PLOT',
      entityId: 'plot-1',
      evidenceType: 'PHOTO',
      contentHash: 'a'.repeat(64),
    }, { EXPO_PUBLIC_API_URL: 'https://api.example' })).rejects.toThrow('authentication_required');
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
