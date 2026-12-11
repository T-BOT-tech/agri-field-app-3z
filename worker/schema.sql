-- Canonical schema for fresh D1 databases.
-- Existing databases must use worker/migrations/*.sql.

CREATE TABLE IF NOT EXISTS organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED', 'ARCHIVED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  role TEXT NOT NULL DEFAULT 'VIEWER' CHECK (role IN ('OWNER', 'ADMIN', 'MANAGER', 'FIELD_AGENT', 'REVIEWER', 'VIEWER')),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INVITED', 'DISABLED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (organization_id, email)
);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  name TEXT NOT NULL,
  project_type TEXT NOT NULL DEFAULT 'AGRICULTURE',
  configuration_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAUSED', 'ARCHIVED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS project_members (
  project_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('MANAGER', 'FIELD_AGENT', 'REVIEWER', 'VIEWER')),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INVITED', 'REMOVED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (project_id, user_id)
);

CREATE TABLE IF NOT EXISTS farmers (
  farmer_id TEXT PRIMARY KEY,
  organization_id TEXT,
  project_id TEXT,
  national_id TEXT UNIQUE,
  first_name TEXT NOT NULL,
  last_name TEXT,
  phone_number TEXT,
  gender TEXT,
  date_of_birth TEXT,
  village_name TEXT,
  cooperative_id TEXT,
  qr_code_hash TEXT UNIQUE,
  biometric_voice_hash TEXT,
  credit_score INTEGER DEFAULT 0,
  sync_status TEXT DEFAULT 'PENDING',
  created_by TEXT,
  updated_by TEXT,
  device_id TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS plots (
  plot_id TEXT PRIMARY KEY,
  organization_id TEXT,
  project_id TEXT,
  farmer_id TEXT,
  plot_code TEXT UNIQUE,
  plot_name TEXT DEFAULT 'Main Plot',
  area_hectares REAL NOT NULL,
  elevation_meters REAL,
  slope_percentage REAL,
  geometry_type TEXT NOT NULL,
  geojson_data TEXT NOT NULL,
  eudr_deforestation_risk TEXT DEFAULT 'UNKNOWN',
  primary_crop TEXT,
  planting_year INTEGER,
  sync_status TEXT DEFAULT 'PENDING',
  created_by TEXT,
  updated_by TEXT,
  device_id TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS surveys (
  survey_id TEXT PRIMARY KEY,
  organization_id TEXT,
  project_id TEXT,
  plot_id TEXT,
  farmer_id TEXT NOT NULL,
  agent_id TEXT NOT NULL,
  schema_id TEXT NOT NULL,
  schema_version INTEGER NOT NULL,
  estimated_yield_kg REAL,
  actual_harvest_kg REAL,
  pest_infestation_level TEXT,
  survey_duration_seconds INTEGER NOT NULL,
  form_data_json TEXT NOT NULL,
  confidence_rating TEXT DEFAULT 'HIGH',
  photo_manifest_json TEXT,
  merkle_proof_hash TEXT NOT NULL,
  gps_latitude REAL,
  gps_longitude REAL,
  gps_accuracy_meters REAL,
  sync_status TEXT DEFAULT 'PENDING',
  created_by TEXT,
  updated_by TEXT,
  device_id TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS survey_schemas (
  schema_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  organization_id TEXT,
  project_id TEXT,
  created_by TEXT,
  title TEXT NOT NULL,
  description TEXT,
  schema_json TEXT NOT NULL,
  is_active INTEGER DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (schema_id, version)
);

CREATE TABLE IF NOT EXISTS marketplace_templates (
  template_id TEXT PRIMARY KEY,
  organization_id TEXT,
  project_id TEXT,
  created_by TEXT,
  name TEXT NOT NULL,
  description TEXT,
  version INTEGER NOT NULL,
  manifest TEXT NOT NULL,
  downloads INTEGER DEFAULT 0,
  rating REAL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sync_queue (
  queue_id INTEGER PRIMARY KEY AUTOINCREMENT,
  organization_id TEXT,
  project_id TEXT,
  actor_id TEXT,
  device_id TEXT,
  idempotency_key TEXT,
  client_version TEXT,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  priority INTEGER DEFAULT 2,
  payload_json TEXT NOT NULL,
  status TEXT DEFAULT 'PENDING',
  retry_count INTEGER DEFAULT 0,
  last_error TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_log (
  log_id INTEGER PRIMARY KEY AUTOINCREMENT,
  organization_id TEXT,
  project_id TEXT,
  device_id TEXT,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  actor_id TEXT,
  detail_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sync_events (
  sync_event_id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL,
  organization_id TEXT NOT NULL,
  project_id TEXT,
  actor_id TEXT,
  device_id TEXT,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  operation TEXT NOT NULL CHECK (operation IN ('CREATE', 'UPDATE', 'DELETE')),
  client_version TEXT,
  payload_json TEXT NOT NULL,
  received_at TEXT NOT NULL DEFAULT (datetime('now')),
  applied_at TEXT,
  status TEXT NOT NULL DEFAULT 'RECEIVED' CHECK (status IN ('RECEIVED', 'APPLIED', 'REJECTED', 'CONFLICT')),
  error_json TEXT
);

CREATE TABLE IF NOT EXISTS conflicts (
  conflict_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  project_id TEXT,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  incoming_event_id TEXT NOT NULL,
  current_version INTEGER,
  incoming_version INTEGER,
  current_payload_json TEXT,
  incoming_payload_json TEXT NOT NULL,
  resolution_status TEXT NOT NULL DEFAULT 'OPEN' CHECK (resolution_status IN ('OPEN', 'ACCEPTED', 'REJECTED', 'MERGED', 'APPLIED')),
  resolved_by TEXT,
  resolved_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS evidence (
  evidence_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  project_id TEXT,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  evidence_type TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  captured_at TEXT,
  captured_by TEXT,
  device_id TEXT,
  latitude REAL,
  longitude REAL,
  accuracy_meters REAL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'VERIFIED', 'REJECTED')),
  content_type TEXT,
  content_length INTEGER,
  storage_etag TEXT,
  uploaded_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (organization_id, content_hash)
);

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

CREATE INDEX IF NOT EXISTS idx_users_org ON users(organization_id);
CREATE INDEX IF NOT EXISTS idx_projects_org ON projects(organization_id);
CREATE INDEX IF NOT EXISTS idx_project_members_user ON project_members(user_id);
CREATE INDEX IF NOT EXISTS idx_farmers_org_project ON farmers(organization_id, project_id);
CREATE INDEX IF NOT EXISTS idx_plots_org_project ON plots(organization_id, project_id);
CREATE INDEX IF NOT EXISTS idx_surveys_org_project ON surveys(organization_id, project_id);
CREATE INDEX IF NOT EXISTS idx_schemas_org_project ON survey_schemas(organization_id, project_id);
CREATE INDEX IF NOT EXISTS idx_templates_org_project ON marketplace_templates(organization_id, project_id);
CREATE INDEX IF NOT EXISTS idx_sync_queue_tenant ON sync_queue(organization_id, project_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_sync_queue_idempotency ON sync_queue(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_audit_tenant_time ON audit_log(organization_id, project_id, created_at);
CREATE INDEX IF NOT EXISTS idx_sync_events_entity ON sync_events(organization_id, project_id, entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_sync_events_status ON sync_events(status, received_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_sync_events_tenant_idempotency ON sync_events(organization_id, COALESCE(project_id, ''), idempotency_key);
CREATE INDEX IF NOT EXISTS idx_conflicts_open ON conflicts(organization_id, project_id, resolution_status);
CREATE INDEX IF NOT EXISTS idx_evidence_entity ON evidence(organization_id, project_id, entity_type, entity_id);

-- First-class field work domain: assignments, activities, submissions and review history.
-- Every row is tenant/project scoped. Idempotency keys make offline retries safe.
CREATE TABLE IF NOT EXISTS work_assignments (
  assignment_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  assigned_to TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  instructions TEXT,
  priority TEXT NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('LOW','NORMAL','HIGH','URGENT')),
  due_at TEXT,
  status TEXT NOT NULL DEFAULT 'ASSIGNED'
    CHECK (status IN ('ASSIGNED','IN_PROGRESS','SUBMITTED','ACCEPTED','RETURNED','CANCELLED')),
  related_farmer_id TEXT,
  related_farm_id TEXT,
  related_plot_id TEXT,
  form_schema_id TEXT,
  form_schema_version INTEGER,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_by TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  device_id TEXT,
  idempotency_key TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (organization_id, project_id, idempotency_key),
  FOREIGN KEY (related_farmer_id) REFERENCES farmers(farmer_id),
  FOREIGN KEY (related_farm_id) REFERENCES farms(farm_id),
  FOREIGN KEY (related_plot_id) REFERENCES plots(plot_id)
);

CREATE TABLE IF NOT EXISTS work_assignment_activities (
  activity_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  assignment_id TEXT NOT NULL REFERENCES work_assignments(assignment_id),
  activity_type TEXT NOT NULL,
  title TEXT NOT NULL,
  notes TEXT,
  payload_json TEXT NOT NULL DEFAULT '{}',
  related_farmer_id TEXT,
  related_farm_id TEXT,
  related_plot_id TEXT,
  survey_id TEXT,
  evidence_ids_json TEXT NOT NULL DEFAULT '[]',
  occurred_at TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  device_id TEXT,
  idempotency_key TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (organization_id, project_id, idempotency_key),
  FOREIGN KEY (related_farmer_id) REFERENCES farmers(farmer_id),
  FOREIGN KEY (related_farm_id) REFERENCES farms(farm_id),
  FOREIGN KEY (related_plot_id) REFERENCES plots(plot_id),
  FOREIGN KEY (survey_id) REFERENCES surveys(survey_id)
);

CREATE TABLE IF NOT EXISTS work_submissions (
  submission_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  assignment_id TEXT NOT NULL REFERENCES work_assignments(assignment_id),
  submitted_by TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED','ACCEPTED','RETURNED')),
  summary TEXT,
  activity_snapshot_json TEXT NOT NULL,
  evidence_ids_json TEXT NOT NULL DEFAULT '[]',
  idempotency_key TEXT NOT NULL,
  submitted_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (organization_id, project_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS work_review_decisions (
  decision_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  submission_id TEXT NOT NULL REFERENCES work_submissions(submission_id),
  assignment_id TEXT NOT NULL REFERENCES work_assignments(assignment_id),
  reviewer_id TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('ACCEPT','RETURN')),
  reason TEXT,
  idempotency_key TEXT NOT NULL,
  decided_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (organization_id, project_id, idempotency_key),
  CHECK (decision != 'RETURN' OR length(trim(COALESCE(reason,''))) > 0)
);

CREATE INDEX IF NOT EXISTS idx_work_assignments_assignee ON work_assignments(organization_id, project_id, assigned_to, status, due_at);
CREATE INDEX IF NOT EXISTS idx_work_assignments_status ON work_assignments(organization_id, project_id, status, updated_at);
CREATE INDEX IF NOT EXISTS idx_work_activities_assignment ON work_assignment_activities(organization_id, project_id, assignment_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_work_submissions_assignment ON work_submissions(organization_id, project_id, assignment_id, submitted_at);
CREATE INDEX IF NOT EXISTS idx_work_reviews_submission ON work_review_decisions(organization_id, project_id, submission_id, decided_at);
