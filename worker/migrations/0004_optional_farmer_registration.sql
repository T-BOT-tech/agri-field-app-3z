-- Allow field teams to register a farmer using a preferred name only.
-- Last name, locality and QR are optional; empty QR hashes are normalized to NULL.
PRAGMA foreign_keys = OFF;

CREATE TABLE farmers_v2 (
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

INSERT INTO farmers_v2 (
  farmer_id, organization_id, project_id, national_id, first_name, last_name,
  phone_number, gender, date_of_birth, village_name, cooperative_id, qr_code_hash,
  biometric_voice_hash, credit_score, sync_status, created_by, updated_by,
  device_id, version, created_at, updated_at, deleted_at
)
SELECT
  farmer_id, organization_id, project_id, national_id, first_name, NULLIF(last_name, ''),
  phone_number, gender, date_of_birth, NULLIF(village_name, ''), cooperative_id,
  NULLIF(qr_code_hash, ''), biometric_voice_hash, credit_score, sync_status,
  created_by, updated_by, device_id, version, created_at, updated_at, deleted_at
FROM farmers;

DROP TABLE farmers;
ALTER TABLE farmers_v2 RENAME TO farmers;
CREATE INDEX IF NOT EXISTS idx_farmers_org_project ON farmers(organization_id, project_id);

PRAGMA foreign_keys = ON;
