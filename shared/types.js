// shared/types.js — entity types and table mappings shared by mobile + worker

export const ENTITY_TYPES = ['FARMER', 'PLOT', 'SURVEY', 'MEDIA', 'SCHEMA'];

export const SYNC_STATUSES = ['PENDING', 'SYNCED', 'FAILED'];

export const EUDR_RISK_LEVELS = ['PASS', 'WARNING', 'FAIL', 'UNKNOWN'];

/** Minimum plot area (hectares) requiring full polygon under EUDR rules */
export const EUDR_POLYGON_THRESHOLD_HA = 4;

export function tableForEntity(entityType) {
  return {
    FARMER: 'farmers',
    PLOT: 'plots',
    SURVEY: 'surveys',
    MEDIA: 'surveys',
    SCHEMA: 'survey_schemas',
  }[entityType];
}

export function idFieldForEntity(entityType) {
  return {
    FARMER: 'farmer_id',
    PLOT: 'plot_id',
    SURVEY: 'survey_id',
    MEDIA: 'survey_id',
    SCHEMA: 'schema_id',
  }[entityType];
}
