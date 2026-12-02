import { createHash, webcrypto } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { configureSha256Provider, generateMerkleProof, generateSurveyProofV2, sha256Bytes, sha256Hex, surveyMerklePayload } from '@agri-field/shared';

globalThis.crypto ||= webcrypto;

const digestWithNodeCrypto = async (bytes) => createHash('sha256').update(Buffer.from(bytes)).digest();

describe('shared SHA-256 platform adapter', () => {
  it('preserves the Worker Web Crypto SHA-256 string format', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('hashes exact binary bytes, including a typed-array view offset', async () => {
    configureSha256Provider(digestWithNodeCrypto);
    const backing = new Uint8Array([99, 0, 1, 2, 99]);
    expect(await sha256Bytes(backing.subarray(1, 4))).toBe('ae4b3280e56e2faf83f414a6e3dabe9d5fbe18976544c05fed121accb85b53fc');
  });

  it('keeps legacy v1 payload concatenation and proof digest unchanged', async () => {
    const payload = { plot_id: 'plot-1', farmer_id: 'farmer-1', estimated_yield_kg: 10, form_data_json: '{}', created_at: '2026-01-01T00:00:00.000Z' };
    expect(surveyMerklePayload(payload)).toBe('plot-1farmer-110{}2026-01-01T00:00:00.000Z');
    expect(await generateMerkleProof(payload)).toBe('37d3794014d9611f29a6d68f8e06a1df43e2a9c988bd4f9b06347d2d1abefcb6');
  });

  it('keeps the v2 canonical survey proof format stable', async () => {
    const survey = {
      survey_id: 'survey-1', plot_id: null, farmer_id: 'farmer-1', agent_id: 'agent-1',
      schema_id: 'schema-1', schema_version: 1, estimated_yield_kg: 10,
      actual_harvest_kg: null, pest_infestation_level: null, survey_duration_seconds: 30,
      form_data_json: '{}', confidence_rating: 'HIGH', photo_manifest_json: null,
      gps_latitude: null, gps_longitude: null, gps_accuracy_meters: null,
    };
    expect(await generateSurveyProofV2(survey)).toBe('v2:c47ea1a82f7cb1520f4368377f310efd91b560f2cb2f460c7b0f707934396618');
  });
});
