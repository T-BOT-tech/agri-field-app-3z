// shared/types.js — entity types and table mappings shared by mobile + worker

export const ENTITY_TYPES = ['FARMER', 'PLOT', 'SURVEY', 'MEDIA', 'SCHEMA', 'FARM', 'FARMER_FARM', 'FARM_PLOT', 'CROP_CYCLE', 'PRODUCTION_RECORD'];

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
    SCHEMA: 'survey_schemas', FARM: 'farms', FARMER_FARM: 'farmer_farms', FARM_PLOT: 'farm_plots', CROP_CYCLE: 'crop_cycles', PRODUCTION_RECORD: 'production_records',
  }[entityType];
}

export function idFieldForEntity(entityType) {
  return {
    FARMER: 'farmer_id',
    PLOT: 'plot_id',
    SURVEY: 'survey_id',
    MEDIA: 'survey_id',
    SCHEMA: 'schema_id', FARM: 'farm_id', FARMER_FARM: 'relationship_id', FARM_PLOT: 'farm_plot_id', CROP_CYCLE: 'cycle_id', PRODUCTION_RECORD: 'production_id',
  }[entityType];
}
