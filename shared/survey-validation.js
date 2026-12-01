const SUPPORTED_FIELD_TYPES = new Set(['text', 'number', 'select', 'boolean', 'photo']);

function parseJsonObject(value) {
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { return null; }
  }
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

function isEmpty(value) {
  return value === undefined || value === null || value === '';
}

function optionValue(option) {
  return option && typeof option === 'object' ? option.value : option;
}

export function validateSurveyAnswers(schemaInput, answersInput) {
  const schema = parseJsonObject(schemaInput);
  const answers = parseJsonObject(answersInput);
  if (!schema || !Array.isArray(schema.fields) || !answers) {
    return { ok: false, reason: 'invalid_survey_schema_or_answers' };
  }

  const fieldsById = new Map();
  for (const field of schema.fields) {
    if (!field || typeof field.id !== 'string' || !field.id.trim() || fieldsById.has(field.id)) {
      return { ok: false, reason: 'invalid_survey_schema' };
    }
    if (!SUPPORTED_FIELD_TYPES.has(field.type)) {
      return { ok: false, reason: 'unsupported_survey_field_type', field: field.id };
    }
    if (field.type === 'select' && (!Array.isArray(field.options) || field.options.length === 0)) {
      return { ok: false, reason: 'invalid_survey_schema', field: field.id };
    }
    if (field.dependsOn && (
      typeof field.dependsOn !== 'object' ||
      typeof field.dependsOn.field !== 'string' ||
      !Object.prototype.hasOwnProperty.call(field.dependsOn, 'value') ||
      !fieldsById.has(field.dependsOn.field) && !schema.fields.some(candidate => candidate?.id === field.dependsOn.field)
    )) {
      return { ok: false, reason: 'invalid_survey_schema', field: field.id };
    }
    fieldsById.set(field.id, field);
  }

  for (const answerKey of Object.keys(answers)) {
    if (!fieldsById.has(answerKey)) return { ok: false, reason: 'unknown_survey_answer', field: answerKey };
  }

  for (const field of fieldsById.values()) {
    const visible = !field.dependsOn || answers[field.dependsOn.field] === field.dependsOn.value;
    const value = answers[field.id];
    if (!visible) {
      if (!isEmpty(value)) return { ok: false, reason: 'hidden_survey_answer_present', field: field.id };
      continue;
    }
    if (field.required && isEmpty(value)) return { ok: false, reason: 'required_survey_answer_missing', field: field.id };
    if (isEmpty(value)) continue;

    if (field.type === 'text' || field.type === 'photo') {
      if (typeof value !== 'string') return { ok: false, reason: 'invalid_survey_answer_type', field: field.id };
      if (field.minLength !== undefined && value.length < field.minLength) return { ok: false, reason: 'survey_answer_below_min_length', field: field.id };
      if (field.maxLength !== undefined && value.length > field.maxLength) return { ok: false, reason: 'survey_answer_above_max_length', field: field.id };
    } else if (field.type === 'number') {
      if (typeof value !== 'number' || !Number.isFinite(value)) return { ok: false, reason: 'invalid_survey_answer_type', field: field.id };
      if (field.min !== undefined && value < field.min) return { ok: false, reason: 'survey_answer_below_minimum', field: field.id };
      if (field.max !== undefined && value > field.max) return { ok: false, reason: 'survey_answer_above_maximum', field: field.id };
    } else if (field.type === 'boolean') {
      if (typeof value !== 'boolean') return { ok: false, reason: 'invalid_survey_answer_type', field: field.id };
    } else if (field.type === 'select') {
      if (!field.options.some(option => optionValue(option) === value)) {
        return { ok: false, reason: 'invalid_survey_select_option', field: field.id };
      }
    }
  }

  return { ok: true };
}

export function validateSurveyAnswerProjection(payload) {
  let answers;
  try {
    answers = typeof payload.form_data_json === 'string' ? JSON.parse(payload.form_data_json) : payload.form_data_json;
  } catch {
    return { ok: false, reason: 'invalid_survey_schema_or_answers' };
  }
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
    return { ok: false, reason: 'invalid_survey_schema_or_answers' };
  }
  for (const field of ['estimated_yield_kg', 'actual_harvest_kg', 'pest_infestation_level', 'confidence_rating']) {
    if (Object.prototype.hasOwnProperty.call(answers, field) &&
        !Object.is(answers[field], payload[field] ?? null)) {
      return { ok: false, reason: 'survey_answer_projection_mismatch', field };
    }
  }
  return { ok: true };
}
