CREATE TABLE _fresh_schema_assertions (
  assertion TEXT PRIMARY KEY,
  passed INTEGER NOT NULL CHECK (passed = 1)
);
INSERT INTO _fresh_schema_assertions
SELECT 'farmer tenant column', CASE WHEN EXISTS (SELECT 1 FROM pragma_table_info('farmers') WHERE name='organization_id') THEN 1 ELSE 0 END;
INSERT INTO _fresh_schema_assertions
SELECT 'survey version column', CASE WHEN EXISTS (SELECT 1 FROM pragma_table_info('surveys') WHERE name='version') THEN 1 ELSE 0 END;
INSERT INTO _fresh_schema_assertions
SELECT 'evidence metadata columns', CASE WHEN (SELECT COUNT(*) FROM pragma_table_info('evidence') WHERE name IN ('content_type','content_length','storage_etag','uploaded_at'))=4 THEN 1 ELSE 0 END;
INSERT INTO _fresh_schema_assertions
SELECT 'sync event index', CASE WHEN EXISTS (SELECT 1 FROM sqlite_master WHERE type='index' AND name='idx_sync_events_entity') THEN 1 ELSE 0 END;
SELECT assertion, passed FROM _fresh_schema_assertions ORDER BY assertion;

INSERT INTO _fresh_schema_assertions
SELECT 'tenant-scoped idempotency index', CASE WHEN EXISTS (SELECT 1 FROM sqlite_master WHERE type='index' AND name='idx_sync_events_tenant_idempotency') THEN 1 ELSE 0 END;
