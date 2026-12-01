CREATE TABLE _migration_test_assertions (
  assertion TEXT PRIMARY KEY,
  passed INTEGER NOT NULL CHECK (passed = 1)
);
INSERT INTO _migration_test_assertions
SELECT 'farmer preserved', CASE WHEN EXISTS (SELECT 1 FROM farmers WHERE farmer_id='farmer-wrangler-1' AND first_name='Aster' AND last_name='Bekele') THEN 1 ELSE 0 END;
INSERT INTO _migration_test_assertions
SELECT 'plot preserved', CASE WHEN EXISTS (SELECT 1 FROM plots WHERE plot_id='plot-wrangler-1' AND farmer_id='farmer-wrangler-1' AND area_hectares=1.25) THEN 1 ELSE 0 END;
INSERT INTO _migration_test_assertions
SELECT 'survey preserved', CASE WHEN EXISTS (SELECT 1 FROM surveys WHERE survey_id='survey-wrangler-1' AND merkle_proof_hash='proof-wrangler-1') THEN 1 ELSE 0 END;
INSERT INTO _migration_test_assertions
SELECT 'legacy tenant remains unassigned', CASE WHEN (SELECT organization_id FROM farmers WHERE farmer_id='farmer-wrangler-1') IS NULL THEN 1 ELSE 0 END;
INSERT INTO _migration_test_assertions
SELECT 'version default applied', CASE WHEN (SELECT version FROM farmers WHERE farmer_id='farmer-wrangler-1')=1 THEN 1 ELSE 0 END;
INSERT INTO _migration_test_assertions
SELECT 'foundation tables created', CASE WHEN (SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name IN ('organizations','users','projects','project_members','sync_events','conflicts','evidence'))=7 THEN 1 ELSE 0 END;
INSERT INTO _migration_test_assertions
SELECT 'evidence metadata added', CASE WHEN (SELECT COUNT(*) FROM pragma_table_info('evidence') WHERE name IN ('content_type','content_length','storage_etag','uploaded_at'))=4 THEN 1 ELSE 0 END;
SELECT assertion, passed FROM _migration_test_assertions ORDER BY assertion;

-- The same idempotency key may be reused by another tenant/project, but not
-- twice within the same organization/project scope.
INSERT INTO sync_events (sync_event_id,idempotency_key,organization_id,project_id,entity_type,entity_id,operation,payload_json)
VALUES ('event-tenant-a','shared-key','org-a','project-a','FARMER','farmer-a','CREATE','{}');
INSERT INTO sync_events (sync_event_id,idempotency_key,organization_id,project_id,entity_type,entity_id,operation,payload_json)
VALUES ('event-tenant-b','shared-key','org-b','project-b','FARMER','farmer-b','CREATE','{}');
INSERT OR IGNORE INTO sync_events (sync_event_id,idempotency_key,organization_id,project_id,entity_type,entity_id,operation,payload_json)
VALUES ('event-duplicate','shared-key','org-a','project-a','FARMER','farmer-c','CREATE','{}');
INSERT INTO _migration_test_assertions
SELECT 'tenant-scoped idempotency', CASE WHEN (SELECT COUNT(*) FROM sync_events WHERE idempotency_key='shared-key')=2 THEN 1 ELSE 0 END;

-- Verify that equal/older versions cannot overwrite a row after it advances.
INSERT INTO farmers (farmer_id,first_name,last_name,village_name,qr_code_hash,organization_id,project_id,version)
VALUES ('farmer-version-wrangler-1','Version Winner','Bekele','Kebele 01','qr-version-wrangler-1','org-v','project-v',2)
ON CONFLICT (farmer_id) DO UPDATE SET first_name=excluded.first_name,version=excluded.version
WHERE farmers.version < excluded.version
  AND farmers.organization_id = excluded.organization_id
  AND farmers.project_id IS excluded.project_id;
INSERT INTO farmers (farmer_id,first_name,last_name,village_name,qr_code_hash,organization_id,project_id,version)
VALUES ('farmer-version-wrangler-1','Stale Overwrite','Bekele','Kebele 01','qr-version-wrangler-1','org-v','project-v',2)
ON CONFLICT (farmer_id) DO UPDATE SET first_name=excluded.first_name,version=excluded.version
WHERE farmers.version < excluded.version
  AND farmers.organization_id = excluded.organization_id
  AND farmers.project_id IS excluded.project_id;
INSERT INTO farmers (farmer_id,first_name,last_name,village_name,qr_code_hash,organization_id,project_id,version)
VALUES ('farmer-version-wrangler-1','Cross Tenant Overwrite','Bekele','Kebele 01','qr-version-wrangler-1','org-other','project-other',3)
ON CONFLICT (farmer_id) DO UPDATE SET first_name=excluded.first_name,version=excluded.version
WHERE farmers.version < excluded.version
  AND farmers.organization_id = excluded.organization_id
  AND farmers.project_id IS excluded.project_id;
INSERT INTO _migration_test_assertions
SELECT 'conditional version upsert preserves tenant owner', CASE WHEN (SELECT first_name='Version Winner' AND version=2 AND organization_id='org-v' AND project_id='project-v' FROM farmers WHERE farmer_id='farmer-version-wrangler-1') THEN 1 ELSE 0 END;

