// mobile/src/core/field-workflow.js
// Field workflow boundary: durable local evidence capture first, then
// authenticated metadata + binary upload when connectivity/auth are available.

import { generateSurveyProofV2, parseSurveyEvidenceManifest, serializeSurveyEvidenceManifest } from '@agri-field/shared';
import { getAuthToken, getDeviceId, getProjectId } from './session';
import { getApiBaseUrl } from './api-config';
import { removePersistedEvidenceFile } from './evidence-file-storage';

const MAX_RETRIES = 6;

const requireApiBase = getApiBaseUrl;

function exactArrayBuffer(bytes) {
  if (bytes instanceof ArrayBuffer) return bytes;
  if (ArrayBuffer.isView(bytes)) return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  throw new Error('evidence_bytes_invalid');
}

function base64ToBytes(value) {
  const binary = globalThis.atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function readLocalBytes(uri) {
  const FileSystem = await import('expo-file-system/legacy');
  const encoded = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
  return base64ToBytes(encoded);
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

export async function createEvidenceMetadata({ entityType, entityId, evidenceType, evidenceId, contentHash, capturedAt = new Date().toISOString(), latitude = null, longitude = null, accuracyMeters = null, metadata = {}, fileName = 'evidence.bin' }, env = process.env) {
  if (!entityType || !entityId || !evidenceType || !contentHash) throw new Error('evidence_metadata_required');
  const response = await authenticatedRequest('/api/v1/evidence', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...(evidenceId ? { evidence_id: evidenceId } : {}), entity_type: entityType, entity_id: entityId, evidence_type: evidenceType, content_hash: contentHash, storage_key: fileName, captured_at: capturedAt, latitude, longitude, accuracy_meters: accuracyMeters, metadata }),
  }, env);
  if (!response.ok) throw new Error(`evidence_metadata_failed_${response.status}`);
  return response.json();
}

export async function uploadEvidenceBytes(evidenceId, bytes, contentHash, contentType = 'application/octet-stream', env = process.env) {
  if (!evidenceId || !bytes || !contentHash) throw new Error('evidence_upload_required');
  const body = exactArrayBuffer(bytes);
  const response = await authenticatedRequest(`/api/v1/evidence/${encodeURIComponent(evidenceId)}/upload`, {
    method: 'PUT',
    headers: { 'Content-Type': contentType, 'Content-Length': String(body.byteLength), 'X-Content-SHA256': contentHash },
    body,
  }, env);
  if (!response.ok) throw new Error(`evidence_upload_failed_${response.status}`);
  return response.json();
}

/**
 * Recover records left in UPLOADING after an app crash or process kill.
 * The row is durable, and the evidence ID is deterministic, so retrying is safe.
 */
export async function recoverInterruptedEvidenceQueue(db) {
  const interrupted = await db.query('evidence_queue').find({ status: 'UPLOADING' });
  const now = new Date().toISOString();
  for (const item of interrupted) {
    await db.query('evidence_queue').update(
      { evidence_id: item.evidence_id },
      { status: 'PENDING', updated_at: now, last_error: 'recovered_after_restart' },
    );
  }
  return interrupted.length;
}

/** Persist evidence before any network call. A deterministic evidence ID prevents duplicate records on retry. */
export async function enqueueEvidence(db, input) {
  const contentHash = String(input.contentHash || '').toLowerCase();
  if (!input.localUri || !/^[a-f0-9]{64}$/.test(contentHash) ||
      !Number.isSafeInteger(input.contentLength) || input.contentLength < 1) {
    throw new Error('evidence_queue_required');
  }
  const evidenceId = input.evidenceId || `ev_${contentHash}`;
  const now = new Date().toISOString();
  const existing = await db.query('evidence_queue').findOne({ evidence_id: evidenceId });
  if (existing) {
    const sameProvenance =
      existing.entity_type === input.entityType &&
      existing.entity_id === input.entityId &&
      existing.evidence_type === input.evidenceType &&
      String(existing.content_hash).toLowerCase() === contentHash &&
      existing.content_length === input.contentLength;
    if (!sameProvenance) throw new Error('evidence_content_already_assigned_to_different_record');
    return existing;
  }
  const row = {
    evidence_id: evidenceId, entity_type: input.entityType, entity_id: input.entityId, evidence_type: input.evidenceType,
    local_uri: input.localUri, content_hash: contentHash, content_length: input.contentLength,
    content_type: input.contentType || 'application/octet-stream', captured_at: input.capturedAt || now,
    latitude: input.latitude ?? null, longitude: input.longitude ?? null, accuracy_meters: input.accuracyMeters ?? null,
    metadata_json: JSON.stringify(input.metadata || {}), file_name: input.fileName || 'evidence.bin', status: 'PENDING',
    retry_count: 0, last_error: null, created_at: now, updated_at: now,
  };
  await db.query('evidence_queue').insert(row);
  return row;
}

export async function retryEvidenceUpload(db, evidenceId) {
  if (!evidenceId || typeof evidenceId !== 'string') throw new Error('evidence_retry_id_required');
  const query = db.query('evidence_queue');
  const item = await query.findOne({ evidence_id: evidenceId });
  if (!item) throw new Error('evidence_retry_item_not_found');
  if (item.status !== 'FAILED') throw new Error('evidence_retry_item_not_failed');
  await query.update(
    { evidence_id: evidenceId },
    { status: 'PENDING', retry_count: 0, last_error: null, updated_at: new Date().toISOString() },
  );
  return { retried: true, evidence_id: evidenceId, status: 'PENDING' };
}

/**
 * Attach a successfully uploaded survey photo to the local survey snapshot.
 * Recompute the v2 proof after changing the client-authored manifest so the
 * next sync sends a self-consistent snapshot. This is safe to retry: evidence
 * IDs are unique in the manifest and serialization is deterministic.
 */
export async function attachUploadedSurveyEvidence(db, item) {
  if (item.entity_type !== 'SURVEY' || item.evidence_type !== 'PHOTO') return { attached: false, reason: 'not_survey_photo' };
  const survey = await db.query('surveys').findOne({ survey_id: item.entity_id });
  if (!survey) throw new Error('survey_not_found_for_evidence_manifest');

  const existing = parseSurveyEvidenceManifest(survey.photo_manifest_json);
  if (!existing.ok) throw new Error(existing.reason);
  const uploadedRows = await db.query('evidence_queue').find({ status: 'UPLOADED' });
  const byId = new Map(existing.items.map(reference => [reference.evidence_id, reference]));
  for (const row of uploadedRows) {
    if (row.entity_type === 'SURVEY' && row.entity_id === item.entity_id && row.evidence_type === 'PHOTO') {
      byId.set(row.evidence_id, { evidence_id: row.evidence_id, content_hash: row.content_hash });
    }
  }
  byId.set(item.evidence_id, { evidence_id: item.evidence_id, content_hash: item.content_hash });
  const manifest = serializeSurveyEvidenceManifest([...byId.values()]);
  if (manifest === survey.photo_manifest_json) return { attached: false, unchanged: true };

  const updatedSnapshot = { ...survey, photo_manifest_json: manifest };
  const proof = await generateSurveyProofV2(updatedSnapshot);
  await db.query('surveys').update(
    { survey_id: item.entity_id },
    {
      photo_manifest_json: manifest,
      merkle_proof_hash: proof,
      sync_status: 'PENDING',
      updated_at: new Date().toISOString(),
    },
  );
  return { attached: true, count: byId.size, manifest };
}

function assertEvidenceServerProvenance(serverEvidence, item, { uploaded = false } = {}) {
  if (!serverEvidence || serverEvidence.evidence_id !== item.evidence_id ||
      String(serverEvidence.entity_type || '').toUpperCase() !== item.entity_type ||
      String(serverEvidence.entity_id || '') !== String(item.entity_id) ||
      String(serverEvidence.content_hash || '').toLowerCase() !== String(item.content_hash).toLowerCase()) {
    throw new Error('evidence_server_provenance_mismatch');
  }
  if (uploaded && (!serverEvidence.uploaded_at ||
      Number(serverEvidence.content_length) !== Number(item.content_length))) {
    throw new Error('evidence_server_upload_confirmation_invalid');
  }
  return true;
}

async function markEvidenceUploadedAndCleanup(db, item, cleanupFile) {
  await db.query('evidence_queue').update(
    { evidence_id: item.evidence_id },
    { status: 'UPLOADED', last_error: null, updated_at: new Date().toISOString() },
  );
  // Cleanup is best-effort and only follows a durable UPLOADED read-back.
  try {
    const persisted = await db.query('evidence_queue').findOne({ evidence_id: item.evidence_id });
    if (!persisted || persisted.status !== 'UPLOADED') return false;
    const references = await db.query('evidence_queue').find({ local_uri: item.local_uri });
    if (!references.length || references.some(row => row.status !== 'UPLOADED')) return false;
    return await cleanupFile(item.local_uri, item.content_hash);
  } catch {
    // Never roll back server-confirmed upload because local cleanup failed.
    return false;
  }
}

async function cleanupPreviouslyUploadedEvidenceFiles(db, cleanupFile) {
  try {
    const uploadedRows = await db.query('evidence_queue').find({ status: 'UPLOADED' });
    const visitedUris = new Set();
    for (const item of uploadedRows) {
      if (!item.local_uri || visitedUris.has(item.local_uri)) continue;
      visitedUris.add(item.local_uri);
      const references = await db.query('evidence_queue').find({ local_uri: item.local_uri });
      if (references.length && references.every(row => row.status === 'UPLOADED')) {
        await Promise.resolve(cleanupFile(item.local_uri, item.content_hash)).catch(() => false);
      }
    }
  } catch {
    // A cleanup sweep is best-effort; upload queue processing remains independent.
  }
}

export async function processEvidenceQueue(db, env = process.env, { readBytes = readLocalBytes, cleanupFile = removePersistedEvidenceFile } = {}) {
  await cleanupPreviouslyUploadedEvidenceFiles(db, cleanupFile);
  const token = await getAuthToken();
  const projectId = await getProjectId();
  if (!token || !projectId) return { uploaded: 0, deferred: true };
  const pending = await db.query('evidence_queue').find({ status: 'PENDING' });
  let uploaded = 0;
  for (const item of pending) {
    if (item.retry_count >= MAX_RETRIES) {
      await db.query('evidence_queue').update({ evidence_id: item.evidence_id }, { status: 'FAILED', last_error: item.last_error || 'evidence_retry_limit_reached', updated_at: new Date().toISOString() });
      continue;
    }
    const now = new Date().toISOString();
    await db.query('evidence_queue').update({ evidence_id: item.evidence_id }, { status: 'UPLOADING', updated_at: now });
    try {
      const metadata = await createEvidenceMetadata({ entityType: item.entity_type, entityId: item.entity_id, evidenceType: item.evidence_type, evidenceId: item.evidence_id, contentHash: item.content_hash, capturedAt: item.captured_at, latitude: item.latitude, longitude: item.longitude, accuracyMeters: item.accuracy_meters, metadata: JSON.parse(item.metadata_json || '{}'), fileName: item.file_name }, env);
      assertEvidenceServerProvenance(metadata, item, { uploaded: Boolean(metadata.uploaded_at) });
      if (metadata.uploaded_at) {
        await attachUploadedSurveyEvidence(db, item);
        await markEvidenceUploadedAndCleanup(db, item, cleanupFile);
        uploaded += 1;
        continue;
      }
      const bytes = await readBytes(item.local_uri);
      if (bytes.byteLength !== item.content_length) throw new Error('local_content_length_mismatch');
      const uploadResult = await uploadEvidenceBytes(item.evidence_id, bytes, item.content_hash, item.content_type, env);
      if (!uploadResult || uploadResult.evidence_id !== item.evidence_id || String(uploadResult.content_hash || '').toLowerCase() !== String(item.content_hash).toLowerCase()) throw new Error('evidence_server_upload_confirmation_invalid');
      await attachUploadedSurveyEvidence(db, item);
      await markEvidenceUploadedAndCleanup(db, item, cleanupFile);
      uploaded += 1;
    } catch (error) {
      const retryCount = item.retry_count + 1;
      await db.query('evidence_queue').update({ evidence_id: item.evidence_id }, { status: retryCount >= MAX_RETRIES ? 'FAILED' : 'PENDING', retry_count: retryCount, last_error: String(error?.message || error), updated_at: new Date().toISOString() });
    }
  }
  return { uploaded, deferred: false };
}

export async function captureAndUploadEvidence(input, env = process.env) {
  // Online convenience path. For real field capture use enqueueEvidence first.
  const metadata = await createEvidenceMetadata(input, env);
  return uploadEvidenceBytes(metadata.evidence_id, input.bytes, input.contentHash, input.contentType, env);
}
