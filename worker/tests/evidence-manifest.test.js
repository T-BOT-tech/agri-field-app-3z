import { describe, expect, it } from 'vitest';
import {
  MAX_SURVEY_EVIDENCE_ITEMS,
  parseSurveyEvidenceManifest,
  serializeSurveyEvidenceManifest,
} from '../../shared/evidence-manifest.js';

const HASH_A = 'a'.repeat(64);
const HASH_B = 'b'.repeat(64);
const manifest = items => JSON.stringify({ version: 1, items });

describe('survey evidence manifest contract', () => {
  it('treats an absent manifest as no evidence references', () => {
    expect(parseSurveyEvidenceManifest(null)).toEqual({ ok: true, manifest: null, items: [] });
    expect(parseSurveyEvidenceManifest(undefined)).toEqual({ ok: true, manifest: null, items: [] });
  });

  it('accepts and normalizes a version 1 manifest', () => {
    expect(parseSurveyEvidenceManifest(manifest([
      { evidence_id: 'evidence_1', content_hash: HASH_A.toUpperCase() },
      { evidence_id: 'evidence-2', content_hash: HASH_B },
    ]))).toMatchObject({
      ok: true,
      manifest: { version: 1, items: [
        { evidence_id: 'evidence_1', content_hash: HASH_A },
        { evidence_id: 'evidence-2', content_hash: HASH_B },
      ] },
    });
  });

  it('rejects malformed JSON, unsupported versions and unknown envelope fields', () => {
    expect(parseSurveyEvidenceManifest('{')).toMatchObject({ ok: false, reason: 'survey_evidence_manifest_invalid' });
    expect(parseSurveyEvidenceManifest(manifest([]).replace('"version":1', '"version":2'))).toMatchObject({ ok: false });
    expect(parseSurveyEvidenceManifest(JSON.stringify({ version: 1, items: [], trusted: true }))).toMatchObject({ ok: false });
  });

  it('rejects unknown item fields and malformed IDs or hashes', () => {
    expect(parseSurveyEvidenceManifest(manifest([{ evidence_id: '../other', content_hash: HASH_A }]))).toMatchObject({ ok: false });
    expect(parseSurveyEvidenceManifest(manifest([{ evidence_id: 'ev-1', content_hash: 'not-a-hash' }]))).toMatchObject({ ok: false });
    expect(parseSurveyEvidenceManifest(manifest([{ evidence_id: 'ev-1', content_hash: HASH_A, status: 'VERIFIED' }]))).toMatchObject({ ok: false });
  });

  it('rejects duplicate evidence IDs and duplicate content hashes', () => {
    expect(parseSurveyEvidenceManifest(manifest([
      { evidence_id: 'ev-1', content_hash: HASH_A },
      { evidence_id: 'ev-1', content_hash: HASH_B },
    ]))).toMatchObject({ ok: false, reason: 'survey_evidence_manifest_duplicate' });
    expect(parseSurveyEvidenceManifest(manifest([
      { evidence_id: 'ev-1', content_hash: HASH_A },
      { evidence_id: 'ev-2', content_hash: HASH_A },
    ]))).toMatchObject({ ok: false, reason: 'survey_evidence_manifest_duplicate' });
  });

  it('enforces item count and encoded byte limits', () => {
    const tooMany = Array.from({ length: MAX_SURVEY_EVIDENCE_ITEMS + 1 }, (_, i) => ({
      evidence_id: `ev-${i}`, content_hash: i.toString(16).padStart(64, '0'),
    }));
    expect(parseSurveyEvidenceManifest(manifest(tooMany))).toMatchObject({ ok: false });
    expect(parseSurveyEvidenceManifest(' '.repeat(16 * 1024 + 1))).toMatchObject({ ok: false });
  });

  it('serializes only validated normalized references', () => {
    const encoded = serializeSurveyEvidenceManifest([{ evidence_id: 'ev-1', content_hash: HASH_A.toUpperCase() }]);
    expect(JSON.parse(encoded)).toEqual({ version: 1, items: [{ evidence_id: 'ev-1', content_hash: HASH_A }] });
    expect(() => serializeSurveyEvidenceManifest([{ evidence_id: 'bad/id', content_hash: HASH_A }])).toThrow(TypeError);
  });
});
