-- Allow a conflict to record successful application of its incoming snapshot.
-- Rebuild the table because SQLite cannot alter an existing CHECK constraint.
-- Preserve every conflict row and payload exactly; no conflict is auto-resolved.
CREATE TABLE conflicts_v2 (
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
  resolution_status TEXT NOT NULL DEFAULT 'OPEN'
    CHECK (resolution_status IN ('OPEN', 'ACCEPTED', 'REJECTED', 'MERGED', 'APPLIED')),
  resolved_by TEXT,
  resolved_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO conflicts_v2 (
  conflict_id, organization_id, project_id, entity_type, entity_id,
  incoming_event_id, current_version, incoming_version,
  current_payload_json, incoming_payload_json, resolution_status,
  resolved_by, resolved_at, created_at
)
SELECT
  conflict_id, organization_id, project_id, entity_type, entity_id,
  incoming_event_id, current_version, incoming_version,
  current_payload_json, incoming_payload_json, resolution_status,
  resolved_by, resolved_at, created_at
FROM conflicts;

DROP TABLE conflicts;
ALTER TABLE conflicts_v2 RENAME TO conflicts;
