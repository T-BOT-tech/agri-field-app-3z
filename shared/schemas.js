// shared/schemas.js — default survey schema definitions

export const DEFAULT_SURVEY_SCHEMA = {
  title: 'Field Survey',
  description: 'Standard crop yield & condition survey',
  schema_id: 'default_schema',
  version: 1,
  fields: [
    {
      id: 'estimated_yield_kg',
      label: 'Estimated Yield (kg)',
      type: 'number',
      required: true,
      min: 0,
    },
    {
      id: 'pest_infestation_level',
      label: 'Pest Infestation Level',
      type: 'select',
      required: true,
      options: ['None', 'Low', 'Medium', 'High'],
    },
    { id: 'crop_photo', label: 'Crop Photo', type: 'photo', required: false },
  ],
};
