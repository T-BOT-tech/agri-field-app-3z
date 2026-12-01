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

  it('fails closed when there is no authenticated session', async () => {
    sessionMocks.getAuthToken.mockResolvedValue(null);
    const client = new MarketplaceClient({}, { baseUrl: 'https://worker.example.test' });
    await expect(client.listTemplates()).rejects.toThrow('authentication_required');
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
