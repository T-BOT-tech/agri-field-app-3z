-- P0-01B: read-only verification queries.
-- Run these against a target D1 database after applying 0001_platform_foundation.sql.
-- This file intentionally performs NO writes.

-- 1. Foundation tables must exist.
SELECT name
FROM sqlite_master
WHERE type = 'table'
  AND name IN ('organizations', 'users', 'projects', 'project_members', 'sync_events', 'conflicts', 'evidence')
ORDER BY name;

-- 2. Operational tables must contain tenant columns.
SELECT m.name AS table_name, p.name AS column_name
FROM sqlite_master AS m
JOIN pragma_table_info(m.name) AS p
WHERE m.type = 'table'
  AND m.name IN ('farmers', 'plots', 'surveys', 'survey_schemas', 'marketplace_templates', 'sync_queue', 'audit_log')
  AND p.name IN ('organization_id', 'project_id')
ORDER BY m.name, p.name;

-- 3. Legacy/orphaned operational rows.
-- These MUST be reviewed before tenant enforcement is enabled.
SELECT 'farmers' AS table_name, COUNT(*) AS rows_without_org
FROM farmers WHERE organization_id IS NULL
UNION ALL
SELECT 'plots', COUNT(*) FROM plots WHERE organization_id IS NULL
UNION ALL
SELECT 'surveys', COUNT(*) FROM surveys WHERE organization_id IS NULL
UNION ALL
SELECT 'survey_schemas', COUNT(*) FROM survey_schemas WHERE organization_id IS NULL
UNION ALL
SELECT 'marketplace_templates', COUNT(*) FROM marketplace_templates WHERE organization_id IS NULL
UNION ALL
SELECT 'sync_queue', COUNT(*) FROM sync_queue WHERE organization_id IS NULL
UNION ALL
SELECT 'audit_log', COUNT(*) FROM audit_log WHERE organization_id IS NULL;

-- 4. Project rows whose organization is missing are invalid.
SELECT COUNT(*) AS projects_without_org
FROM projects
WHERE organization_id IS NULL;

-- 5. Users whose organization is missing are invalid.
SELECT COUNT(*) AS users_without_org
FROM users
WHERE organization_id IS NULL;

-- 6. Membership references that cannot be resolved.
SELECT COUNT(*) AS orphan_project_members
FROM project_members pm
LEFT JOIN projects p ON p.id = pm.project_id
LEFT JOIN users u ON u.id = pm.user_id
WHERE p.id IS NULL OR u.id IS NULL;

-- 7. Duplicate sync idempotency keys should be impossible after migration.
SELECT idempotency_key, COUNT(*) AS duplicate_count
FROM sync_queue
WHERE idempotency_key IS NOT NULL
GROUP BY idempotency_key
HAVING COUNT(*) > 1;

-- 8. Evidence content hashes duplicated inside an organization should be impossible.
SELECT organization_id, content_hash, COUNT(*) AS duplicate_count
FROM evidence
GROUP BY organization_id, content_hash
HAVING COUNT(*) > 1;


-- 9. The server-side sync event ledger must use tenant/project-scoped keys.
SELECT name
FROM sqlite_master
WHERE type = 'index'
  AND name = 'idx_sync_events_tenant_idempotency';

-- 10. Plot ownership must agree with its farmer when a farmer is assigned.
SELECT COUNT(*) AS plots_with_farmer_scope_mismatch
FROM plots p
LEFT JOIN farmers f ON f.farmer_id = p.farmer_id
WHERE p.farmer_id IS NOT NULL
  AND (
    f.farmer_id IS NULL
    OR (p.organization_id IS NOT NULL AND f.organization_id IS NOT NULL AND p.organization_id <> f.organization_id)
    OR (p.project_id IS NOT NULL AND f.project_id IS NOT NULL AND p.project_id <> f.project_id)
  );

-- 11. Survey ownership must agree with its farmer and optional plot.
SELECT COUNT(*) AS surveys_with_scope_mismatch
FROM surveys s
LEFT JOIN farmers f ON f.farmer_id = s.farmer_id
LEFT JOIN plots p ON p.plot_id = s.plot_id
WHERE f.farmer_id IS NULL
   OR (s.organization_id IS NOT NULL AND f.organization_id IS NOT NULL AND s.organization_id <> f.organization_id)
   OR (s.project_id IS NOT NULL AND f.project_id IS NOT NULL AND s.project_id <> f.project_id)
   OR (s.plot_id IS NOT NULL AND (
        p.plot_id IS NULL
        OR (s.organization_id IS NOT NULL AND p.organization_id IS NOT NULL AND s.organization_id <> p.organization_id)
        OR (s.project_id IS NOT NULL AND p.project_id IS NOT NULL AND s.project_id <> p.project_id)
        OR (p.farmer_id IS NOT NULL AND p.farmer_id <> s.farmer_id)
      ));
