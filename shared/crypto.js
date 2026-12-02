// shared/crypto.js — stable SHA-256 proof helpers used by mobile + worker.
// The default provider uses Web Crypto (Worker/web). Native mobile installs an
// Expo Crypto provider at application bootstrap; payload serialization is shared.

let sha256Provider = async (bytes) => {
  if (!globalThis.crypto?.subtle?.digest) throw new Error('sha256_provider_unavailable');
  return globalThis.crypto.subtle.digest('SHA-256', bytes);
};

/** Install a platform SHA-256 implementation before generating proofs. */
export function configureSha256Provider(provider) {
  if (typeof provider !== 'function') throw new TypeError('sha256_provider_invalid');
  sha256Provider = provider;
}

/** Hash exact bytes without string or Base64 re-encoding. */
export async function sha256Bytes(input) {
  let bytes;
  if (input instanceof ArrayBuffer) bytes = new Uint8Array(input);
  else if (ArrayBuffer.isView(input)) bytes = new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  else throw new TypeError('sha256_bytes_invalid');
  const digest = await sha256Provider(bytes);
  const view = digest instanceof ArrayBuffer
    ? new Uint8Array(digest)
    : ArrayBuffer.isView(digest)
      ? new Uint8Array(digest.buffer, digest.byteOffset, digest.byteLength)
      : null;
  if (!view || view.byteLength !== 32) throw new Error('sha256_digest_invalid');
  return Array.from(view, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(raw) {
  return sha256Bytes(new TextEncoder().encode(raw));
}

// Legacy proof v1. Keep payload serialization unchanged so already-captured
// offline surveys remain verifiable.
export async function generateMerkleProof({
  plot_id,
  farmer_id,
  estimated_yield_kg,
  form_data_json,
  created_at,
}) {
  return sha256Hex(surveyMerklePayload({
    plot_id,
    farmer_id,
    estimated_yield_kg,
    form_data_json,
    created_at,
  }));
}

export function surveyMerklePayload(payload) {
  return `${payload.plot_id}${payload.farmer_id}${payload.estimated_yield_kg}${payload.form_data_json}${payload.created_at}`;
}

// Proof v2 binds the complete client-authored survey domain snapshot. Server-owned
// tenancy, actor, sync and timestamp metadata are deliberately excluded.
export const SURVEY_PROOF_V2_FIELDS = Object.freeze([
  'survey_id', 'plot_id', 'farmer_id', 'agent_id', 'schema_id', 'schema_version',
  'estimated_yield_kg', 'actual_harvest_kg', 'pest_infestation_level',
  'survey_duration_seconds', 'form_data_json', 'confidence_rating',
  'photo_manifest_json', 'gps_latitude', 'gps_longitude', 'gps_accuracy_meters',
]);

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonicalize(value[key])]));
}

function canonicalJsonField(value) {
  if (typeof value !== 'string') return value;
  try { return JSON.stringify(canonicalize(JSON.parse(value))); }
  catch { return value; }
}

export function surveyProofV2Payload(payload) {
  const snapshot = Object.fromEntries(SURVEY_PROOF_V2_FIELDS.map((field) => [field, payload[field] ?? null]));
  snapshot.form_data_json = canonicalJsonField(snapshot.form_data_json);
  snapshot.photo_manifest_json = canonicalJsonField(snapshot.photo_manifest_json);
  return JSON.stringify(canonicalize(snapshot));
}

export async function generateSurveyProofV2(payload) {
  return `v2:${await sha256Hex(surveyProofV2Payload(payload))}`;
}
