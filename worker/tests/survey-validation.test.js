import { describe, expect, it } from 'vitest';
import { validateSurveyAnswers, validateSurveyAnswerProjection } from '@agri-field/shared';

const schema = {
  schema_id: 'field-survey',
  version: 4,
  fields: [
    { id: 'yield', label: 'Yield', type: 'number', required: true, min: 0, max: 1000 },
    { id: 'pest', label: 'Pest level', type: 'select', required: true, options: ['None', 'Low', 'Medium', 'High'] },
    { id: 'notes', label: 'Notes', type: 'text', required: false, maxLength: 120 },
    { id: 'confirmed', label: 'Confirmed', type: 'boolean', required: false },
    { id: 'photo', label: 'Photo', type: 'photo', required: false },
    { id: 'details', label: 'Details', type: 'text', required: true, dependsOn: { field: 'confirmed', value: true } },
  ],
};

describe('schema-driven survey answer validation', () => {
  it('accepts correctly typed answers matching the exact schema', () => {
    expect(validateSurveyAnswers(JSON.stringify(schema), JSON.stringify({
      yield: 12.5,
      pest: 'Low',
      notes: 'Healthy crop',
      confirmed: true,
      photo: null,
      details: 'Checked',
    }))).toEqual({ ok: true });
  });

  it('rejects missing required fields', () => {
    expect(validateSurveyAnswers(schema, { yield: 12, pest: null })).toMatchObject({
      ok: false, reason: 'required_survey_answer_missing', field: 'pest',
    });
  });

  it('rejects numeric strings and out-of-range values', () => {
    expect(validateSurveyAnswers(schema, { yield: '12', pest: 'Low' })).toMatchObject({
      ok: false, reason: 'invalid_survey_answer_type', field: 'yield',
    });
    expect(validateSurveyAnswers(schema, { yield: 1001, pest: 'Low' })).toMatchObject({
      ok: false, reason: 'survey_answer_above_maximum', field: 'yield',
    });
  });

  it('rejects select values that are not in the published options', () => {
    expect(validateSurveyAnswers(schema, { yield: 1, pest: 'Severe' })).toMatchObject({
      ok: false, reason: 'invalid_survey_select_option', field: 'pest',
    });
  });

  it('rejects unknown answer fields and non-visible conditional answers', () => {
    expect(validateSurveyAnswers(schema, { yield: 1, pest: 'None', extra: 'x' })).toMatchObject({
      ok: false, reason: 'unknown_survey_answer', field: 'extra',
    });
    expect(validateSurveyAnswers(schema, { yield: 1, pest: 'None', details: 'should be hidden' })).toMatchObject({
      ok: false, reason: 'hidden_survey_answer_present', field: 'details',
    });
  });

  it('does not require conditional fields while their condition is false', () => {
    expect(validateSurveyAnswers(schema, { yield: 1, pest: 'None', confirmed: false })).toEqual({ ok: true });
  });

  it('rejects malformed schema and answer JSON', () => {
    expect(validateSurveyAnswers('{bad', '{}')).toMatchObject({ ok: false, reason: 'invalid_survey_schema_or_answers' });
    expect(validateSurveyAnswers(schema, '{bad')).toMatchObject({ ok: false, reason: 'invalid_survey_schema_or_answers' });
  });

  it('rejects inconsistent top-level projections of schema answers', () => {
    expect(validateSurveyAnswerProjection({
      estimated_yield_kg: 14,
      pest_infestation_level: 'Low',
      form_data_json: JSON.stringify({ estimated_yield_kg: 12, pest_infestation_level: 'Low' }),
    })).toMatchObject({ ok: false, reason: 'survey_answer_projection_mismatch', field: 'estimated_yield_kg' });
    expect(validateSurveyAnswerProjection({
      estimated_yield_kg: 12,
      pest_infestation_level: 'Low',
      form_data_json: JSON.stringify({ estimated_yield_kg: 12, pest_infestation_level: 'Low' }),
    })).toEqual({ ok: true });
  });

  it('fails closed on unsupported field types and malformed select definitions', () => {
    expect(validateSurveyAnswers({ fields: [{ id: 'x', type: 'date' }] }, {})).toMatchObject({
      ok: false, reason: 'unsupported_survey_field_type', field: 'x',
    });
    expect(validateSurveyAnswers({ fields: [{ id: 'x', type: 'select', options: [] }] }, {})).toMatchObject({
      ok: false, reason: 'invalid_survey_schema', field: 'x',
    });
  });
});
