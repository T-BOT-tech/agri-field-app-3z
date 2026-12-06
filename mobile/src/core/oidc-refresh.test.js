import { beforeEach, describe, expect, it, vi } from 'vitest';

const secureStore = {
  getItemAsync: vi.fn(),
  setItemAsync: vi.fn(),
  deleteItemAsync: vi.fn(),
};
const session = {
  getRefreshToken: vi.fn(),
  setAuthToken: vi.fn(),
  setRefreshToken: vi.fn(),
  clearAuthSession: vi.fn(),
};
vi.mock('expo-secure-store', () => secureStore);
vi.mock('./session', () => session);

const issuer = 'https://identity.example.test';
const metadata = { issuer, token_endpoint: 'https://identity.example.test/oauth/token', revocation_endpoint: 'https://identity.example.test/oauth/revoke' };

describe('OIDC refresh lifecycle', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    process.env.EXPO_PUBLIC_OIDC_ISSUER = issuer;
    process.env.EXPO_PUBLIC_OIDC_CLIENT_ID = 'mobile-public-client';
    process.env.EXPO_PUBLIC_OIDC_REDIRECT_URI = 'agrifield://callback';
    session.getRefreshToken.mockResolvedValue('stored-refresh-token');
    session.setAuthToken.mockResolvedValue(undefined);
    session.setRefreshToken.mockResolvedValue(undefined);
    session.clearAuthSession.mockResolvedValue(undefined);
    secureStore.getItemAsync.mockResolvedValue(JSON.stringify({ issuer, metadata }));
    global.fetch = vi.fn();
  });

  it('exchanges the stored refresh token and securely persists rotated credentials', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ access_token: 'new-access-token', refresh_token: 'rotated-refresh-token' }),
    });

    const { refreshAccessToken } = await import('./oidc-refresh');
    await expect(refreshAccessToken()).resolves.toBe('new-access-token');

    const body = global.fetch.mock.calls[0][1].body;
    expect(body).toContain('grant_type=refresh_token');
    expect(body).toContain('client_id=mobile-public-client');
    expect(body).toContain('refresh_token=stored-refresh-token');
    expect(session.setAuthToken).toHaveBeenCalledWith('new-access-token');
    expect(session.setRefreshToken).toHaveBeenCalledWith('rotated-refresh-token');
  });

  it('revokes the stored refresh token using the provider revocation endpoint', async () => {
    global.fetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({}) });
    const { revokeRefreshToken } = await import('./oidc-refresh');
    await expect(revokeRefreshToken()).resolves.toBe(true);
    expect(global.fetch.mock.calls[0][0]).toBe(metadata.revocation_endpoint);
    expect(global.fetch.mock.calls[0][1].body).toContain('token_type_hint=refresh_token');
    expect(global.fetch.mock.calls[0][1].body).toContain('token=stored-refresh-token');
  });

  it('reports an unsuccessful revocation response without blocking local logout', async () => {
    global.fetch.mockResolvedValue({ ok: false, status: 400, json: async () => ({ error: 'invalid_request' }) });
    const { revokeRefreshToken } = await import('./oidc-refresh');
    await expect(revokeRefreshToken()).resolves.toBe(false);
  });

  it('preserves the current refresh token when the provider does not rotate it in the response', async () => {
    global.fetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({ access_token: 'new-access-token' }) });
    const { refreshAccessToken } = await import('./oidc-refresh');
    await expect(refreshAccessToken()).resolves.toBe('new-access-token');
    expect(session.setRefreshToken).not.toHaveBeenCalled();
  });

  it('clears the local session when the provider rejects a revoked refresh token', async () => {
    global.fetch.mockResolvedValue({ ok: false, status: 400, json: async () => ({ error: 'invalid_grant' }) });
    const { refreshAccessToken } = await import('./oidc-refresh');
    await expect(refreshAccessToken()).resolves.toBeNull();
    expect(session.clearAuthSession).toHaveBeenCalledOnce();
  });

  it('does not make a network request when no refresh token is stored', async () => {
    session.getRefreshToken.mockResolvedValue(null);
    const { refreshAccessToken } = await import('./oidc-refresh');
    await expect(refreshAccessToken()).resolves.toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('shares one in-flight refresh request across concurrent callers', async () => {
    let resolveFetch;
    global.fetch.mockReturnValue(new Promise(resolve => { resolveFetch = resolve; }));
    const { refreshAccessToken } = await import('./oidc-refresh');
    const first = refreshAccessToken();
    const second = refreshAccessToken();
    await vi.waitFor(() => expect(global.fetch).toHaveBeenCalledOnce());
    resolveFetch({ ok: true, status: 200, json: async () => ({ access_token: 'shared-access-token', refresh_token: 'shared-refresh-token' }) });
    await expect(Promise.all([first, second])).resolves.toEqual(['shared-access-token', 'shared-access-token']);
  });
});
