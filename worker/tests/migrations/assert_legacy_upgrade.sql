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
