import { beforeEach, describe, expect, it, vi } from 'vitest';

const sessionMocks = vi.hoisted(() => ({
  getAuthToken: vi.fn(),
  getProjectId: vi.fn(),
}));

vi.mock('../../core/session', () => sessionMocks);

import { MarketplaceClient } from './MarketplaceClient';

describe('MarketplaceClient authenticated requests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionMocks.getAuthToken.mockResolvedValue('jwt-token');
    sessionMocks.getProjectId.mockResolvedValue('project-7');
    global.fetch = vi.fn(async () => new Response(JSON.stringify([]), { status: 200 }));
  });

  it('lists templates using the authenticated project context', async () => {
    const client = new MarketplaceClient({}, { baseUrl: 'https://worker.example.test' });
    await client.listTemplates();

    const [url, options] = global.fetch.mock.calls[0];
    expect(url).toContain('/api/v1/templates');
    expect(new URL(url).searchParams.get('project_id')).toBe('project-7');
    expect(options.headers.Authorization).toBe('Bearer jwt-token');
  });

  it('fetches a schema using the authenticated project context', async () => {
    const client = new MarketplaceClient({}, { baseUrl: 'https://worker.example.test' });
    await client.fetchLatestSchema('coffee_survey');

    const [url, options] = global.fetch.mock.calls[0];
    expect(new URL(url).searchParams.get('schema_id')).toBe('coffee_survey');
    expect(new URL(url).searchParams.get('project_id')).toBe('project-7');
    expect(options.headers.Authorization).toBe('Bearer jwt-token');
  });

  it('deserializes the published schema definition while preserving its exact identity and version', async () => {
    global.fetch.mockResolvedValueOnce(new Response(JSON.stringify({
      schema_id: 'coffee_survey',
      version: 4,
      title: 'Coffee survey',
      description: 'Field assessment',
      schema_json: JSON.stringify({ fields: [{ id: 'yield', type: 'number', required: true }] }),
    }), { status: 200 }));
    const client = new MarketplaceClient({}, { baseUrl: 'https://worker.example.test' });
    await expect(client.fetchLatestSchema('coffee_survey')).resolves.toMatchObject({
      schema_id: 'coffee_survey',
      version: 4,
      title: 'Coffee survey',
      fields: [{ id: 'yield', type: 'number', required: true }],
    });
  });

  it('fails closed when there is no authenticated session', async () => {
    sessionMocks.getAuthToken.mockResolvedValue(null);
    const client = new MarketplaceClient({}, { baseUrl: 'https://worker.example.test' });
    await expect(client.listTemplates()).rejects.toThrow('authentication_required');
    expect(global.fetch).not.toHaveBeenCalled();
  });
});


describe('MarketplaceClient canonical API origin', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionMocks.getAuthToken.mockResolvedValue('jwt-token');
    sessionMocks.getProjectId.mockResolvedValue(null);
    process.env.EXPO_PUBLIC_API_URL = 'https://worker.example.test';
    global.fetch = vi.fn(async () => new Response(JSON.stringify([]), { status: 200 }));
  });

  it('uses the shared Expo API origin when no test override is supplied', async () => {
    const client = new MarketplaceClient({});
    await client.listTemplates();
    expect(global.fetch.mock.calls[0][0]).toContain('https://worker.example.test/api/v1/templates');
  });

  it('does not fall back to a placeholder Worker host', async () => {
    delete process.env.EXPO_PUBLIC_API_URL;
    const client = new MarketplaceClient({});
    await expect(client.listTemplates()).rejects.toThrow('api_url_missing');
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
