import { beforeEach, describe, expect, it, vi } from 'vitest';

const secureStore = {
  getItemAsync: vi.fn(),
  setItemAsync: vi.fn(),
  deleteItemAsync: vi.fn(),
};

vi.mock('expo-secure-store', () => secureStore);

const session = {
  getAuthToken: vi.fn(),
  setAuthToken: vi.fn(),
  setProjectId: vi.fn(),
  setUserId: vi.fn(),
  clearAuthSession: vi.fn(),
};

const oidcRefresh = { refreshAccessToken: vi.fn(), revokeRefreshToken: vi.fn() };
vi.mock('./oidc-refresh', () => oidcRefresh);
vi.mock('./session', () => session);

describe('auth client', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    process.env.EXPO_PUBLIC_API_URL = 'https://worker.example.test';
    session.getAuthToken.mockResolvedValue('access-token');
    session.setAuthToken.mockResolvedValue(undefined);
    session.setProjectId.mockResolvedValue(undefined);
    session.setUserId.mockResolvedValue(undefined);
    session.clearAuthSession.mockResolvedValue(undefined);
    oidcRefresh.refreshAccessToken.mockResolvedValue(null);
    oidcRefresh.revokeRefreshToken.mockResolvedValue(false);
    global.fetch = vi.fn();
  });

  it('sends the bearer token to the authenticated session endpoint', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ user: { id: 1 }, organization: { id: 2 } }),
    });

    const { getSession } = await import('./auth-client');
    const result = await getSession();

    expect(result.user.id).toBe(1);
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/auth/me'),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer access-token' }),
      }),
    );
  });

  it('clears the session when a 401 cannot be refreshed', async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: 'invalid_token' }),
    });

    const { getSession, AuthRequiredError } = await import('./auth-client');

    await expect(getSession()).rejects.toBeInstanceOf(AuthRequiredError);
    expect(oidcRefresh.refreshAccessToken).toHaveBeenCalledOnce();
    expect(session.clearAuthSession).toHaveBeenCalledOnce();
  });

  it('refreshes once and retries an API request with the new access token', async () => {
    oidcRefresh.refreshAccessToken.mockResolvedValue('renewed-access-token');
    global.fetch
      .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({ error: 'expired' }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ user: { id: 'user-1' } }) });

    const { getSession } = await import('./auth-client');
    const result = await getSession();

    expect(result.user.id).toBe('user-1');
    expect(global.fetch).toHaveBeenCalledTimes(2);
    expect(global.fetch.mock.calls[1][1].headers.Authorization).toBe('Bearer renewed-access-token');
    expect(session.clearAuthSession).not.toHaveBeenCalled();
  });

  it('clears the session when the renewed token is also rejected', async () => {
    oidcRefresh.refreshAccessToken.mockResolvedValue('renewed-access-token');
    global.fetch
      .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({ error: 'expired' }) })
      .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({ error: 'invalid_token' }) });

    const { getSession, AuthRequiredError } = await import('./auth-client');
    await expect(getSession()).rejects.toBeInstanceOf(AuthRequiredError);
    expect(global.fetch).toHaveBeenCalledTimes(2);
    expect(session.clearAuthSession).toHaveBeenCalledOnce();
  });

  it('revokes the provider refresh token on logout and always clears local credentials', async () => {
    const { logout } = await import('./auth-client');
    await logout();
    expect(oidcRefresh.revokeRefreshToken).toHaveBeenCalledOnce();
    expect(session.clearAuthSession).toHaveBeenCalledOnce();
  });

  it('persists a project only after the server authorizes it', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ projects: [{ id: 7, name: 'Coffee Pilot', status: 'ACTIVE' }] }),
    });

    const { selectProject } = await import('./auth-client');
    const result = await selectProject(7);

    expect(result.id).toBe(7);
    expect(session.setProjectId).toHaveBeenCalledWith('7');
  });

  it('refuses to persist an unauthorized project', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ projects: [{ id: 8, name: 'Other Project', status: 'ACTIVE' }] }),
    });

    const { selectProject } = await import('./auth-client');

    await expect(selectProject(7)).rejects.toThrow('project_not_authorized');
    expect(session.setProjectId).not.toHaveBeenCalled();
  });
});


describe('authenticated user identity persistence', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    process.env.EXPO_PUBLIC_API_URL = 'https://worker.example.test';
    session.getAuthToken.mockResolvedValue('access-token');
    session.setAuthToken.mockResolvedValue(undefined);
    session.setProjectId.mockResolvedValue(undefined);
    session.setUserId.mockResolvedValue(undefined);
    session.clearAuthSession.mockResolvedValue(undefined);
    oidcRefresh.refreshAccessToken.mockResolvedValue(null);
    global.fetch = vi.fn();
  });

  it('persists the verified user id returned by the authenticated session endpoint', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true, status: 200,
      json: async () => ({ user: { id: 'user-42' }, organization: { id: 'org-1' } }),
    }).mockResolvedValueOnce({
      ok: true, status: 200,
      json: async () => ({ projects: [{ id: 'project-1', name: 'Field project' }] }),
    });
    const { establishSession } = await import('./auth-client');
    const result = await establishSession('access-token');
    expect(result.user.id).toBe('user-42');
    expect(session.setUserId).toHaveBeenCalledWith('user-42');
    expect(result.activeProject).toBeNull();
    expect(result.requiresProjectSelection).toBe(true);
    expect(session.setProjectId).not.toHaveBeenCalled();
  });

  it('fails closed if the authenticated session has no user id', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true, status: 200,
      json: async () => ({ organization: { id: 'org-1' } }),
    });
    const { establishSession } = await import('./auth-client');
    await expect(establishSession('access-token')).rejects.toThrow('authenticated_user_id_missing');
    expect(session.setUserId).not.toHaveBeenCalled();
  });
});


describe('explicit project selection during session establishment', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    process.env.EXPO_PUBLIC_API_URL = 'https://worker.example.test';
    session.setAuthToken.mockResolvedValue(undefined);
    session.setUserId.mockResolvedValue(undefined);
    session.setProjectId.mockResolvedValue(undefined);
    session.clearAuthSession.mockResolvedValue(undefined);
    oidcRefresh.refreshAccessToken.mockResolvedValue(null);
    global.fetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ user: { id: 'user-1' }, organization: { id: 'org-1' } }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ projects: [{ id: 'p1' }, { id: 'p2' }] }) });
  });

  it('uses only an explicitly preferred authorized project', async () => {
    const { establishSession } = await import('./auth-client');
    const result = await establishSession('access-token', 'p2');
    expect(result.activeProject.id).toBe('p2');
    expect(result.requiresProjectSelection).toBe(false);
    expect(session.setProjectId).toHaveBeenCalledWith('p2');
  });

  it('clears credentials when session establishment fails', async () => {
    global.fetch.mockReset().mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ organization: { id: 'org-1' } }) });
    const { establishSession } = await import('./auth-client');
    await expect(establishSession('access-token')).rejects.toThrow('authenticated_user_id_missing');
    expect(session.clearAuthSession).toHaveBeenCalled();
  });
});


describe('empty authorized project list', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    process.env.EXPO_PUBLIC_API_URL = 'https://worker.example.test';
    session.setAuthToken.mockResolvedValue(undefined);
    session.setUserId.mockResolvedValue(undefined);
    session.clearAuthSession.mockResolvedValue(undefined);
    oidcRefresh.refreshAccessToken.mockResolvedValue(null);
    global.fetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ user: { id: 'user-no-projects' } }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ projects: [] }) });
  });

  it('keeps the verified identity signed in so the app can show the no-project state', async () => {
    const { establishSession } = await import('./auth-client');
    const result = await establishSession('access-token');
    expect(result.projects).toEqual([]);
    expect(result.activeProject).toBeNull();
    expect(result.requiresProjectSelection).toBe(true);
    expect(session.setUserId).toHaveBeenCalledWith('user-no-projects');
    expect(session.clearAuthSession).toHaveBeenCalledTimes(1);
    expect(session.setProjectId).not.toHaveBeenCalled();
  });
});
