// mobile/src/core/field-workflow.js
// Small orchestration boundary for the field workflow:
// local capture -> authenticated evidence metadata -> binary upload.
// Survey/farmer/plot writes remain offline-first and are synchronized by Dync.

import { getAuthToken, getDeviceId, getProjectId } from './session';

function requireApiBase(env = process.env) {
  const value = env.NEXT_PUBLIC_API_URL || env.EXPO_PUBLIC_API_URL || env.API_URL;
  if (!value) throw new Error('api_url_missing');
  return String(value).replace(/\/$/, '');
}

async function authenticatedRequest(path, options = {}, env = process.env) {
  const token = await getAuthToken();
  const projectId = await getProjectId();
  const deviceId = await getDeviceId();
  if (!token) throw new Error('authentication_required');
  if (!projectId) throw new Error('project_required');

  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  headers.set('X-Project-ID', projectId);
  headers.set('X-Device-ID', deviceId);

  return fetch(`${requireApiBase(env)}${path}`, { ...options, headers });
}

export async function createEvidenceMetadata({
  entityType,
  entityId,
  evidenceType,
  evidenceId,
  contentHash,
  capturedAt = new Date().toISOString(),
  latitude = null,
  longitude = null,
  accuracyMeters = null,
  metadata = {},
  fileName = 'evidence.bin',
}, env = process.env) {
  if (!entityType || !entityId || !evidenceType || !contentHash) throw new Error('evidence_metadata_required');
  const response = await authenticatedRequest('/api/v1/evidence', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...(evidenceId ? { evidence_id: evidenceId } : {}),
      entity_type: entityType,
      entity_id: entityId,
      evidence_type: evidenceType,
      content_hash: contentHash,
      storage_key: fileName,
      captured_at: capturedAt,
      latitude,
      longitude,
      accuracy_meters: accuracyMeters,
      metadata,
    }),
  }, env);
  if (!response.ok) throw new Error(`evidence_metadata_failed_${response.status}`);
  return response.json();
}

export async function uploadEvidenceBytes(evidenceId, bytes, contentHash, contentType = 'application/octet-stream', env = process.env) {
  if (!evidenceId || !bytes || !contentHash) throw new Error('evidence_upload_required');
  const body = bytes instanceof ArrayBuffer ? bytes : bytes.buffer;
  const response = await authenticatedRequest(`/api/v1/evidence/${encodeURIComponent(evidenceId)}/upload`, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(bytes.byteLength),
      'X-Content-SHA256': contentHash,
    },
    body,
  }, env);
  if (!response.ok) throw new Error(`evidence_upload_failed_${response.status}`);
  return response.json();
}

export async function captureAndUploadEvidence(input, env = process.env) {
  // This function is deliberately explicit: the caller owns local capture and
  // hashing, while this boundary owns tenant/auth headers and Worker calls.
  const metadata = await createEvidenceMetadata(input, env);
  try {
    return await uploadEvidenceBytes(metadata.evidence_id, input.bytes, input.contentHash, input.contentType, env);
  } catch (error) {
    // Metadata remains PENDING, allowing a later retry without inventing a new
    // evidence record. The caller can persist metadata locally if offline.
    throw error;
  }
}
