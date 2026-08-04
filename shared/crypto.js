// shared/crypto.js — Merkle proof / SHA-256 helpers used by mobile + worker

export async function sha256Hex(raw) {
  const data = new TextEncoder().encode(raw);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function generateMerkleProof({
  plot_id,
  farmer_id,
  estimated_yield_kg,
  form_data_json,
  created_at,
}) {
  const raw = `${plot_id}${farmer_id}${estimated_yield_kg}${form_data_json}${created_at}`;
  return sha256Hex(raw);
}

export function surveyMerklePayload(payload) {
  return `${payload.plot_id}${payload.farmer_id}${payload.estimated_yield_kg}${payload.form_data_json}${payload.created_at}`;
}
