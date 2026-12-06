// Authenticated API boundary. Token acquisition is intentionally delegated to the
// configured OIDC/provider layer; this module never handles passwords.

import { getApiBaseUrl } from './api-config';
import { getAuthToken, setAuthToken, setProjectId, setUserId, clearAuthSession } from './session';
import { refreshAccessToken, revokeRefreshToken } from './oidc-refresh';

async function send(path, options, token) {
  return fetch(`${getApiBaseUrl()}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
}

async function request(path, options = {}) {
  let token = await getAuthToken();
  if (!token) throw new AuthRequiredError('missing_auth_token');

  let response = await send(path, options, token);
  if (response.status === 401) {
    token = await refreshAccessToken();
    if (!token) {
      await clearAuthSession();
      throw new AuthRequiredError('session_expired');
    }
    // Retry exactly once. A second 401 means the renewed credential is not accepted.
    response = await send(path, options, token);
    if (response.status === 401) {
      await clearAuthSession();
      throw new AuthRequiredError('session_expired');
    }
  }

  if (!response.ok) {
    let detail = null;
    try { detail = await response.json(); } catch {}
    const error = new Error(detail?.error || `api_error_${response.status}`);
    error.status = response.status;
    error.detail = detail;
    throw error;
  }
  return response.json();
}

export async function getSession() { return request('/api/auth/me'); }

export async function listProjects() {
  const data = await request('/api/v1/projects');
  return data.projects || [];
}

export async function selectProject(projectId) {
  if (projectId == null || String(projectId).trim() === '') throw new Error('project_required');
  const projects = await listProjects();
  const project = projects.find(item => String(item.id) === String(projectId));
  if (!project) throw new Error('project_not_authorized');
  await setProjectId(String(project.id));
  return project;
}

// Establish identity first; project context is an explicit user decision.
// A stale account/project context is cleared before accepting a new identity.
export async function establishSession(accessToken, preferredProjectId = null) {
  if (!accessToken) throw new Error('access_token_required');
  await clearAuthSession();
  await setAuthToken(accessToken);
  try {
    const session = await getSession();
    if (!session?.user?.id) throw new Error('authenticated_user_id_missing');
    await setUserId(session.user.id);
    const projects = await listProjects();
    const selected = preferredProjectId == null ? null : projects.find(project => String(project.id) === String(preferredProjectId));
    if (preferredProjectId != null && !selected) throw new Error('preferred_project_not_authorized');
    if (selected) await setProjectId(String(selected.id));
    return { ...session, projects, activeProject: selected, requiresProjectSelection: !selected };
  } catch (error) {
    await clearAuthSession();
    throw error;
  }
}

export async function logout() {
  try { await revokeRefreshToken(); }
  finally { await clearAuthSession(); }
}

export class AuthRequiredError extends Error {
  constructor(message) { super(message); this.name = 'AuthRequiredError'; }
}
