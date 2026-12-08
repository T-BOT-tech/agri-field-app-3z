// Authenticated, project-scoped conflict retrieval and explicit resolution actions.

import { getAuthToken, getProjectId } from './session';
import { getApiBaseUrl } from './api-config';

const apiBase = getApiBaseUrl;

async function request(path, projectId, env = process.env, options = {}) {
  const token = await getAuthToken();
  if (!token) throw new Error('authentication_required');
  if (!projectId) throw new Error('project_required');
  const response = await fetch(`${apiBase(env)}${path}`, {
    method: options.method || 'GET',
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, 'X-Project-ID': projectId, ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
  let body;
  try { body = await response.json(); } catch { body = null; }
  if (!response.ok) throw new Error(body?.error || `conflict_request_failed_${response.status}`);
  return body;
}

export async function fetchOpenConflicts(env = process.env) {
  const projectId = await getProjectId();
  if (!projectId) throw new Error('project_required');
  const result = await request(`/api/v1/conflicts?project_id=${encodeURIComponent(projectId)}&status=OPEN`, projectId, env);
  return Array.isArray(result?.data) ? result.data : [];
}

export async function fetchConflictDetails(conflictId, env = process.env) {
  if (!conflictId) throw new Error('conflict_id_required');
  const projectId = await getProjectId();
  if (!projectId) throw new Error('project_required');
  return request(`/api/v1/conflicts/${encodeURIComponent(conflictId)}?project_id=${encodeURIComponent(projectId)}`, projectId, env);
}


// Reject only the incoming event; the operational entity remains unchanged.
// Apply only server-stored snapshots through entity-specific backend validation.
export async function applyIncomingFarmerConflict(conflictId, env = process.env) {
  if (!conflictId) throw new Error('conflict_id_required');
  const projectId = await getProjectId();
  if (!projectId) throw new Error('project_required');
  return request(`/api/v1/conflicts/${encodeURIComponent(conflictId)}?project_id=${encodeURIComponent(projectId)}`, projectId, env, { method: 'PUT', body: { action: 'APPLY_INCOMING' } });
}

export async function applyIncomingPlotConflict(conflictId, env = process.env) {
  if (!conflictId) throw new Error('conflict_id_required');
  const projectId = await getProjectId();
  if (!projectId) throw new Error('project_required');
  return request(`/api/v1/conflicts/${encodeURIComponent(conflictId)}?project_id=${encodeURIComponent(projectId)}`, projectId, env, { method: 'PUT', body: { action: 'APPLY_INCOMING' } });
}

export async function applyIncomingSurveyConflict(conflictId, env = process.env) {
  if (!conflictId) throw new Error('conflict_id_required');
  const projectId = await getProjectId();
  if (!projectId) throw new Error('project_required');
  return request(`/api/v1/conflicts/${encodeURIComponent(conflictId)}?project_id=${encodeURIComponent(projectId)}`, projectId, env, { method: 'PUT', body: { action: 'APPLY_INCOMING' } });
}

export async function keepServerConflictVersion(conflictId, env = process.env) {
  if (!conflictId) throw new Error('conflict_id_required');
  const projectId = await getProjectId();
  if (!projectId) throw new Error('project_required');
  return request(`/api/v1/conflicts/${encodeURIComponent(conflictId)}?project_id=${encodeURIComponent(projectId)}`, projectId, env, { method: 'PUT', body: { resolution_status: 'REJECTED' } });
}


export async function applyIncomingFarmDomainConflict(conflictId, env = process.env) {
  if (!conflictId) throw new Error('conflict_id_required');
  const projectId = await getProjectId();
  if (!projectId) throw new Error('project_required');
  return request(`/api/v1/conflicts/${encodeURIComponent(conflictId)}?project_id=${encodeURIComponent(projectId)}`, projectId, env, { method: 'PUT', body: { action: 'APPLY_INCOMING' } });
}
