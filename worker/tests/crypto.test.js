import { describe, expect, it } from 'vitest';
import {
  generateMerkleProof,
  generateSurveyProofV2,
  sha256Hex,
  surveyMerklePayload,
  surveyProofV2Payload,
  SURVEY_PROOF_V2_FIELDS,
} from '@agri-field/shared';

const survey = {
  survey_id: 'survey-1',
  plot_id: 'plot-1',
  farmer_id: 'farmer-1',
  agent_id: 'agent-1',
  schema_id: 'schema-1',
  schema_version: 3,
  estimated_yield_kg: 120,
  actual_harvest_kg: null,
  pest_infestation_level: 'LOW',
  survey_duration_seconds: 90,
  form_data_json: JSON.stringify({ crop: 'maize', answers: { moisture: 12, notes: 'field' } }),
  confidence_rating: 'HIGH',
  photo_manifest_json: null,
  gps_latitude: 9.01,
  gps_longitude: 38.75,
  gps_accuracy_meters: 8,
  version: 1,
  created_at: '2026-12-01T10:00:00.000Z',
};

describe('survey integrity proof contracts', () => {
  it('preserves the legacy v1 proof algorithm exactly', async () => {
    const proof = await generateMerkleProof({
      plot_id: survey.plot_id,
      farmer_id: survey.farmer_id,
      estimated_yield_kg: survey.estimated_yield_kg,
      form_data_json: survey.form_data_json,
      created_at: survey.created_at,
    });
    expect(proof).toBe(await sha256Hex(surveyMerklePayload(survey)));
    expect(proof).toMatch(/^[a-f0-9]{64}$/);
  });

  it('creates a self-identifying v2 proof over the canonical survey snapshot', async () => {
    const proof = await generateSurveyProofV2(survey);
    expect(proof).toBe(`v2:${await sha256Hex(surveyProofV2Payload(survey))}`);
    expect(proof).toMatch(/^v2:[a-f0-9]{64}$/);
  });

  it('canonicalizes nested object key order without changing array order', () => {
    const left = { ...survey, form_data_json: JSON.stringify({ b: 2, a: { y: 1, x: 0 }, list: [2, 1] }) };
    const right = { ...survey, form_data_json: JSON.stringify({ a: { x: 0, y: 1 }, b: 2, list: [2, 1] }) };
    expect(surveyProofV2Payload(left)).not.toBe(surveyProofV2Payload(right));
    expect(surveyProofV2Payload({ ...survey, extra_client_property: 'ignored' })).toBe(surveyProofV2Payload(survey));
  });

  it('binds every declared client-authored survey field', () => {
    for (const field of SURVEY_PROOF_V2_FIELDS) {
      const changed = { ...survey, [field]: field === 'version' || field === 'schema_version' || field === 'survey_duration_seconds'
        ? Number(survey[field] || 0) + 1
        : field === 'photo_manifest_json' ? '{"evidence":["evidence-2"]}'
          : field === 'actual_harvest_kg' ? 42
            : field === 'gps_latitude' || field === 'gps_longitude' || field === 'gps_accuracy_meters' ? Number(survey[field] || 0) + 1
              : field === 'estimated_yield_kg' ? 121
                : field === 'plot_id' ? 'plot-2'
                  : field === 'pest_infestation_level' ? 'HIGH'
                    : field === 'confidence_rating' ? 'LOW'
                      : field === 'form_data_json' ? '{"crop":"teff"}'
                        : field === 'schema_id' ? 'schema-2'
                          : field === 'survey_id' ? 'survey-2'
                            : field === 'farmer_id' ? 'farmer-2'
                              : field === 'agent_id' ? 'agent-2'
                                : 'changed' };
      expect(surveyProofV2Payload(changed)).not.toBe(surveyProofV2Payload(survey));
    }
  });

  it('does not bind server-owned timestamps or tenancy and actor metadata', () => {
    const changedMetadata = {
      ...survey,
      created_at: '2030-01-01T00:00:00.000Z',
      updated_at: '2030-01-01T00:00:00.000Z',
      organization_id: 'attacker-org',
      project_id: 'attacker-project',
      created_by: 'attacker',
      updated_by: 'attacker',
      device_id: 'attacker-device',
      sync_status: 'PENDING',
    };
    expect(surveyProofV2Payload(changedMetadata)).toBe(surveyProofV2Payload(survey));
  });
});
