// mobile/src/core/conflict-client.js
// Read-only conflict retrieval. Resolution is intentionally excluded until the
// backend supports an atomic, version-checked entity reconciliation contract.

import { getAuthToken, getProjectId } from './session';

function apiBase(env = process.env) {
  const value = env.EXPO_PUBLIC_API_URL || env.NEXT_PUBLIC_API_URL || env.API_URL;
  if (!value) throw new Error('api_url_missing');
  return String(value).replace(/\/$/, '');
}

async function request(path, env = process.env) {
  const [token, projectId] = await Promise.all([getAuthToken(), getProjectId()]);
  if (!token) throw new Error('authentication_required');
  if (!projectId) throw new Error('project_required');
  const response = await fetch(`${apiBase(env)}${path}`, {
    method: 'GET',
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, 'X-Project-ID': projectId },
  });
  let body;
  try { body = await response.json(); } catch { body = null; }
  if (!response.ok) throw new Error(body?.error || `conflict_request_failed_${response.status}`);
  return body;
}

export async function fetchOpenConflicts(env = process.env) {
  const projectId = await getProjectId();
  if (!projectId) throw new Error('project_required');
  const result = await request(`/api/v1/conflicts?project_id=${encodeURIComponent(projectId)}&status=OPEN`, env);
  return Array.isArray(result?.data) ? result.data : [];
}

export async function fetchConflictDetails(conflictId, env = process.env) {
  if (!conflictId) throw new Error('conflict_id_required');
  const projectId = await getProjectId();
  if (!projectId) throw new Error('project_required');
  return request(`/api/v1/conflicts/${encodeURIComponent(conflictId)}?project_id=${encodeURIComponent(projectId)}`, env);
}
