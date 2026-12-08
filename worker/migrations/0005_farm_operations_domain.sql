-- Tenant- and project-scoped agricultural farm operations domain.
-- This migration creates schema only; API authorization and sync handlers are added separately.
CREATE TABLE IF NOT EXISTS farms (
  farm_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  farm_name TEXT,
  local_reference TEXT,
  locality TEXT,
  administrative_area TEXT,
  country_code TEXT,
  approximate_area_ha REAL CHECK (approximate_area_ha IS NULL OR approximate_area_ha > 0),
  area_source TEXT,
  latitude REAL CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  longitude REAL CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  notes TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_by TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  device_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS farmer_farms (
  relationship_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  farmer_id TEXT NOT NULL REFERENCES farmers(farmer_id),
  farm_id TEXT NOT NULL REFERENCES farms(farm_id),
  relationship_type TEXT NOT NULL CHECK (relationship_type IN ('OPERATOR_MANAGER','TENANT_LESSEE','OWNER_REPORTED','HOUSEHOLD','OTHER')),
  valid_from TEXT,
  valid_to TEXT,
  source TEXT,
  notes TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_by TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  device_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (valid_to IS NULL OR valid_from IS NULL OR valid_to >= valid_from)
);

CREATE TABLE IF NOT EXISTS farm_plots (
  farm_plot_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  farm_id TEXT NOT NULL REFERENCES farms(farm_id),
  plot_id TEXT NOT NULL REFERENCES plots(plot_id),
  valid_from TEXT,
  valid_to TEXT,
  source TEXT,
  notes TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_by TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  device_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (valid_to IS NULL OR valid_from IS NULL OR valid_to >= valid_from)
);

CREATE TABLE IF NOT EXISTS crop_cycles (
  cycle_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  farm_id TEXT NOT NULL REFERENCES farms(farm_id),
  plot_id TEXT REFERENCES plots(plot_id),
  crop_name TEXT NOT NULL,
  variety TEXT,
  season_label TEXT,
  planting_date TEXT,
  expected_harvest_date TEXT,
  actual_harvest_date TEXT,
  status TEXT NOT NULL DEFAULT 'PLANNED' CHECK (status IN ('PLANNED','PLANTED','GROWING','HARVESTED','CLOSED')),
  source TEXT,
  notes TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_by TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  device_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS production_records (
  production_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  cycle_id TEXT REFERENCES crop_cycles(cycle_id),
  farm_id TEXT NOT NULL REFERENCES farms(farm_id),
  plot_id TEXT REFERENCES plots(plot_id),
  record_type TEXT NOT NULL CHECK (record_type IN ('ESTIMATE','ACTUAL')),
  product_name TEXT NOT NULL,
  quantity REAL NOT NULL CHECK (quantity >= 0),
  unit TEXT NOT NULL,
  period_start TEXT,
  period_end TEXT,
  quality_grade TEXT,
  source TEXT,
  evidence_reference TEXT,
  notes TEXT,
  recorded_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_by TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  device_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (period_end IS NULL OR period_start IS NULL OR period_end >= period_start)
);

CREATE INDEX IF NOT EXISTS idx_farms_tenant_project ON farms(organization_id, project_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_farmer_farms_farmer ON farmer_farms(organization_id, project_id, farmer_id);
CREATE INDEX IF NOT EXISTS idx_farmer_farms_farm ON farmer_farms(organization_id, project_id, farm_id);
CREATE INDEX IF NOT EXISTS idx_farm_plots_farm ON farm_plots(organization_id, project_id, farm_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_farm_plots_active_plot ON farm_plots(organization_id, project_id, plot_id) WHERE valid_to IS NULL;
CREATE INDEX IF NOT EXISTS idx_crop_cycles_farm ON crop_cycles(organization_id, project_id, farm_id, status);
CREATE INDEX IF NOT EXISTS idx_crop_cycles_plot ON crop_cycles(organization_id, project_id, plot_id);
CREATE INDEX IF NOT EXISTS idx_production_records_farm ON production_records(organization_id, project_id, farm_id, recorded_at);
CREATE INDEX IF NOT EXISTS idx_production_records_cycle ON production_records(organization_id, project_id, cycle_id);
