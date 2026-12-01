// shared/crypto.js — Merkle proof / SHA-256 helpers used by mobile + worker

export async function sha256Hex(raw) {
  const data = new TextEncoder().encode(raw);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Legacy proof v1. Keep unchanged so already-captured offline surveys remain verifiable.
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
  'survey_id',
  'plot_id',
  'farmer_id',
  'agent_id',
  'schema_id',
  'schema_version',
  'estimated_yield_kg',
  'actual_harvest_kg',
  'pest_infestation_level',
  'survey_duration_seconds',
  'form_data_json',
  'confidence_rating',
  'photo_manifest_json',
  'gps_latitude',
  'gps_longitude',
  'gps_accuracy_meters',
  'version',
]);

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.keys(value).sort().map((key) => [key, canonicalize(value[key])]),
  );
}

function canonicalJsonField(value) {
  if (typeof value !== 'string') return value;
  try {
    return JSON.stringify(canonicalize(JSON.parse(value)));
  } catch {
    return value;
  }
}

export function surveyProofV2Payload(payload) {
  const snapshot = Object.fromEntries(
    SURVEY_PROOF_V2_FIELDS.map((field) => [field, payload[field] ?? null]),
  );
  snapshot.form_data_json = canonicalJsonField(snapshot.form_data_json);
  snapshot.photo_manifest_json = canonicalJsonField(snapshot.photo_manifest_json);
  return JSON.stringify(canonicalize(snapshot));
}

export async function generateSurveyProofV2(payload) {
  return `v2:${await sha256Hex(surveyProofV2Payload(payload))}`;
}
