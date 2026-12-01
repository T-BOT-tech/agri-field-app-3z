-- P0-03: scope sync idempotency to the authenticated tenant and project.
-- Rebuild removes the legacy global UNIQUE(idempotency_key) constraint.
-- COALESCE gives legacy NULL project IDs a deterministic uniqueness scope.
CREATE TABLE sync_events_v2 (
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

INSERT INTO sync_events_v2 (
  sync_event_id, idempotency_key, organization_id, project_id, actor_id, device_id,
  entity_type, entity_id, operation, client_version, payload_json, received_at,
  applied_at, status, error_json
)
SELECT
  sync_event_id, idempotency_key, organization_id, project_id, actor_id, device_id,
  entity_type, entity_id, operation, client_version, payload_json, received_at,
  applied_at, status, error_json
FROM sync_events;

DROP TABLE sync_events;
ALTER TABLE sync_events_v2 RENAME TO sync_events;

CREATE UNIQUE INDEX idx_sync_events_tenant_idempotency
  ON sync_events(organization_id, COALESCE(project_id, ''), idempotency_key);
CREATE INDEX idx_sync_events_entity
  ON sync_events(organization_id, project_id, entity_type, entity_id);
CREATE INDEX idx_sync_events_status
  ON sync_events(status, received_at);
