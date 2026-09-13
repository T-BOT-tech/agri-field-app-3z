-- P0-01: Platform foundation
-- Additive/backward-compatible D1 migration.
-- Legacy rows are intentionally NOT assigned to an organization here.
-- A controlled bootstrap/backfill must happen before tenant-scoped writes
-- are enabled and before these nullable columns are tightened.

PRAGMA foreign_keys = OFF;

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

ALTER TABLE farmers ADD COLUMN organization_id TEXT;
ALTER TABLE farmers ADD COLUMN project_id TEXT;
ALTER TABLE farmers ADD COLUMN created_by TEXT;
ALTER TABLE farmers ADD COLUMN updated_by TEXT;
ALTER TABLE farmers ADD COLUMN device_id TEXT;
ALTER TABLE farmers ADD COLUMN version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE plots ADD COLUMN organization_id TEXT;
ALTER TABLE plots ADD COLUMN project_id TEXT;
ALTER TABLE plots ADD COLUMN created_by TEXT;
ALTER TABLE plots ADD COLUMN updated_by TEXT;
ALTER TABLE plots ADD COLUMN device_id TEXT;
ALTER TABLE plots ADD COLUMN version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE surveys ADD COLUMN organization_id TEXT;
ALTER TABLE surveys ADD COLUMN project_id TEXT;
ALTER TABLE surveys ADD COLUMN created_by TEXT;
ALTER TABLE surveys ADD COLUMN updated_by TEXT;
ALTER TABLE surveys ADD COLUMN device_id TEXT;
ALTER TABLE surveys ADD COLUMN version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE survey_schemas ADD COLUMN organization_id TEXT;
ALTER TABLE survey_schemas ADD COLUMN project_id TEXT;
ALTER TABLE survey_schemas ADD COLUMN created_by TEXT;

ALTER TABLE marketplace_templates ADD COLUMN organization_id TEXT;
ALTER TABLE marketplace_templates ADD COLUMN project_id TEXT;
ALTER TABLE marketplace_templates ADD COLUMN created_by TEXT;

ALTER TABLE sync_queue ADD COLUMN organization_id TEXT;
ALTER TABLE sync_queue ADD COLUMN project_id TEXT;
ALTER TABLE sync_queue ADD COLUMN actor_id TEXT;
ALTER TABLE sync_queue ADD COLUMN device_id TEXT;
ALTER TABLE sync_queue ADD COLUMN idempotency_key TEXT;
ALTER TABLE sync_queue ADD COLUMN client_version TEXT;

ALTER TABLE audit_log ADD COLUMN organization_id TEXT;
ALTER TABLE audit_log ADD COLUMN project_id TEXT;
ALTER TABLE audit_log ADD COLUMN device_id TEXT;

CREATE TABLE IF NOT EXISTS sync_events (
  sync_event_id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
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
  resolution_status TEXT NOT NULL DEFAULT 'OPEN' CHECK (resolution_status IN ('OPEN', 'ACCEPTED', 'REJECTED', 'MERGED')),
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
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (organization_id, content_hash)
);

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
CREATE INDEX IF NOT EXISTS idx_conflicts_open ON conflicts(organization_id, project_id, resolution_status);
CREATE INDEX IF NOT EXISTS idx_evidence_entity ON evidence(organization_id, project_id, entity_type, entity_id);

PRAGMA foreign_keys = ON;
