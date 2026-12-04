// Versioned, strict survey photo-manifest contract. This module validates
// references only; ownership, upload completion and object-byte verification
// must still be performed by the Worker against D1 and R2.
export const SURVEY_EVIDENCE_MANIFEST_VERSION = 1;
export const MAX_SURVEY_EVIDENCE_ITEMS = 20;
export const MAX_SURVEY_EVIDENCE_MANIFEST_BYTES = 16 * 1024;
const EVIDENCE_ID_RE = /^[A-Za-z0-9_-]{1,128}$/;
const SHA256_RE = /^[a-f0-9]{64}$/i;

export function parseSurveyEvidenceManifest(raw) {
  if (raw === null || raw === undefined) {
    return { ok: true, manifest: null, items: [] };
  }
  if (typeof raw !== 'string' || raw.length === 0 ||
      new TextEncoder().encode(raw).byteLength > MAX_SURVEY_EVIDENCE_MANIFEST_BYTES) {
    return { ok: false, reason: 'survey_evidence_manifest_invalid' };
  }

  let value;
  try { value = JSON.parse(raw); } catch {
    return { ok: false, reason: 'survey_evidence_manifest_invalid' };
  }
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).sort().join(',') !== 'items,version' ||
      value.version !== SURVEY_EVIDENCE_MANIFEST_VERSION ||
      !Array.isArray(value.items) || value.items.length > MAX_SURVEY_EVIDENCE_ITEMS) {
    return { ok: false, reason: 'survey_evidence_manifest_invalid' };
  }

  const ids = new Set();
  const hashes = new Set();
  const items = [];
  for (const item of value.items) {
    if (!item || typeof item !== 'object' || Array.isArray(item) ||
        Object.keys(item).sort().join(',') !== 'content_hash,evidence_id' ||
        typeof item.evidence_id !== 'string' || !EVIDENCE_ID_RE.test(item.evidence_id) ||
        typeof item.content_hash !== 'string' || !SHA256_RE.test(item.content_hash)) {
      return { ok: false, reason: 'survey_evidence_manifest_item_invalid' };
    }
    const hash = item.content_hash.toLowerCase();
    if (ids.has(item.evidence_id) || hashes.has(hash)) {
      return { ok: false, reason: 'survey_evidence_manifest_duplicate' };
    }
    ids.add(item.evidence_id);
    hashes.add(hash);
    items.push({ evidence_id: item.evidence_id, content_hash: hash });
  }

  return {
    ok: true,
    manifest: { version: SURVEY_EVIDENCE_MANIFEST_VERSION, items },
    items,
  };
}

export function serializeSurveyEvidenceManifest(items) {
  const parsed = parseSurveyEvidenceManifest(JSON.stringify({
    version: SURVEY_EVIDENCE_MANIFEST_VERSION,
    items,
  }));
  if (!parsed.ok) throw new TypeError(parsed.reason);
  return JSON.stringify(parsed.manifest);
}
