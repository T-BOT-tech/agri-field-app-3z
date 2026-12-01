// src/core/auth-client.js
// Authenticated API boundary. Token acquisition is intentionally delegated to the
// configured OIDC/provider layer; this module never handles passwords.

import { getAuthToken, setAuthToken, setProjectId, setUserId, clearAuthSession } from './session';

function apiBaseUrl() {
  const value = process.env.EXPO_PUBLIC_API_URL || process.env.NEXT_PUBLIC_API_URL;
  if (!value) throw new Error('api_url_missing');
  return value.replace(/\/$/, '');
}

async function request(path, options = {}) {
  const token = await getAuthToken();
  if (!token) throw new AuthRequiredError('missing_auth_token');
  const response = await fetch(`${apiBaseUrl()}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });

  if (response.status === 401) {
    await clearAuthSession();
    throw new AuthRequiredError('session_expired');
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

export async function getSession() {
  return request('/api/auth/me');
}

export async function listProjects() {
  const data = await request('/api/v1/projects');
  return data.projects || [];
}

export async function selectProject(projectId) {
  const projects = await listProjects();
  const project = projects.find(item => String(item.id) === String(projectId));
  if (!project) throw new Error('project_not_authorized');
  await setProjectId(String(project.id));
  return project;
}

// Call this from the app's OIDC callback after the provider returns a verified access token.
export async function establishSession(accessToken, preferredProjectId = null) {
  if (!accessToken) throw new Error('access_token_required');
  await setAuthToken(accessToken);
  const session = await getSession();
  if (!session?.user?.id) throw new Error('authenticated_user_id_missing');
  await setUserId(session.user.id);
  const projects = await listProjects();
  if (!projects.length) throw new Error('no_authorized_projects');
  const selected = preferredProjectId
    ? projects.find(project => String(project.id) === String(preferredProjectId))
    : projects[0];
  if (!selected) throw new Error('preferred_project_not_authorized');
  await setProjectId(String(selected.id));
  return { ...session, projects, activeProject: selected };
}

export async function logout() {
  await clearAuthSession();
}

export class AuthRequiredError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AuthRequiredError';
  }
}
