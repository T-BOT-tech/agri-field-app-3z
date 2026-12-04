-- P0-01B: read-only, row-level legacy ownership inventory.
-- Run only after the platform foundation migration has been applied.
-- This report deliberately proposes NO tenant assignments and performs NO writes.
-- created_by/actor_id/device_id are provenance clues, not ownership authority.
--
-- Review the output with the data owner. Any mapping must be explicit, approved,
-- and supplied separately to a dry-run/backfill process.

-- 1. Farmers with incomplete tenant ownership.
SELECT
  farmer_id,
  organization_id,
  project_id,
  created_by,
  updated_by,
  created_at,
  updated_at,
  CASE WHEN national_id IS NULL OR national_id = '' THEN 0 ELSE 1 END AS has_national_id
FROM farmers
WHERE organization_id IS NULL OR project_id IS NULL
ORDER BY farmer_id;

-- 2. Plots needing ownership review, including the linked farmer's current scope.
-- A linked farmer is evidence for review only; it is not an automatic assignment.
SELECT
  p.plot_id,
  p.farmer_id,
  p.organization_id AS plot_organization_id,
  p.project_id AS plot_project_id,
  f.organization_id AS farmer_organization_id,
  f.project_id AS farmer_project_id,
  p.created_by,
  p.created_at,
  CASE
    WHEN p.farmer_id IS NULL THEN 'NO_FARMER_REFERENCE'
    WHEN f.farmer_id IS NULL THEN 'FARMER_REFERENCE_MISSING'
    WHEN f.organization_id IS NULL OR f.project_id IS NULL THEN 'FARMER_SCOPE_INCOMPLETE'
    WHEN p.organization_id IS NOT NULL AND p.organization_id <> f.organization_id THEN 'ORGANIZATION_MISMATCH'
    WHEN p.project_id IS NOT NULL AND p.project_id <> f.project_id THEN 'PROJECT_MISMATCH'
    ELSE 'RELATIONSHIP_REQUIRES_REVIEW'
  END AS review_signal
FROM plots p
LEFT JOIN farmers f ON f.farmer_id = p.farmer_id
WHERE p.organization_id IS NULL
   OR p.project_id IS NULL
   OR p.farmer_id IS NULL
   OR (p.farmer_id IS NOT NULL AND (
        f.farmer_id IS NULL
        OR f.organization_id IS NULL
        OR f.project_id IS NULL
        OR (p.organization_id IS NOT NULL AND f.organization_id IS NOT NULL AND p.organization_id <> f.organization_id)
        OR (p.project_id IS NOT NULL AND f.project_id IS NOT NULL AND p.project_id <> f.project_id)
      ))
ORDER BY p.plot_id;

-- 3. Surveys needing ownership review, including farmer and optional plot scope.
-- Neither agent_id nor created_by is treated as proof of project ownership.
SELECT
  s.survey_id,
  s.farmer_id,
  s.plot_id,
  s.agent_id,
  s.schema_id,
  s.schema_version,
  s.organization_id AS survey_organization_id,
  s.project_id AS survey_project_id,
  f.organization_id AS farmer_organization_id,
  f.project_id AS farmer_project_id,
  p.organization_id AS plot_organization_id,
  p.project_id AS plot_project_id,
  s.created_by,
  s.created_at,
  CASE
    WHEN f.farmer_id IS NULL THEN 'FARMER_REFERENCE_MISSING'
    WHEN f.organization_id IS NULL OR f.project_id IS NULL THEN 'FARMER_SCOPE_INCOMPLETE'
    WHEN s.plot_id IS NOT NULL AND p.plot_id IS NULL THEN 'PLOT_REFERENCE_MISSING'
    WHEN s.plot_id IS NOT NULL AND p.plot_id IS NOT NULL AND p.farmer_id IS NULL THEN 'PLOT_FARMER_REFERENCE_MISSING'
    WHEN s.organization_id IS NOT NULL AND f.organization_id IS NOT NULL AND s.organization_id <> f.organization_id THEN 'FARMER_ORGANIZATION_MISMATCH'
    WHEN s.project_id IS NOT NULL AND f.project_id IS NOT NULL AND s.project_id <> f.project_id THEN 'FARMER_PROJECT_MISMATCH'
    WHEN s.plot_id IS NOT NULL AND p.farmer_id IS NOT NULL AND p.farmer_id <> s.farmer_id THEN 'PLOT_FARMER_MISMATCH'
    WHEN s.plot_id IS NOT NULL AND s.organization_id IS NOT NULL AND p.organization_id IS NOT NULL AND s.organization_id <> p.organization_id THEN 'PLOT_ORGANIZATION_MISMATCH'
    WHEN s.plot_id IS NOT NULL AND s.project_id IS NOT NULL AND p.project_id IS NOT NULL AND s.project_id <> p.project_id THEN 'PLOT_PROJECT_MISMATCH'
    ELSE 'RELATIONSHIP_REQUIRES_REVIEW'
  END AS review_signal
FROM surveys s
LEFT JOIN farmers f ON f.farmer_id = s.farmer_id
LEFT JOIN plots p ON p.plot_id = s.plot_id
WHERE s.organization_id IS NULL
   OR s.project_id IS NULL
   OR f.farmer_id IS NULL
   OR f.organization_id IS NULL
   OR f.project_id IS NULL
   OR (s.plot_id IS NOT NULL AND p.plot_id IS NULL)
   OR (s.plot_id IS NOT NULL AND p.plot_id IS NOT NULL AND p.farmer_id IS NULL)
   OR (s.plot_id IS NOT NULL AND p.plot_id IS NOT NULL AND (p.organization_id IS NULL OR p.project_id IS NULL))
   OR (s.plot_id IS NOT NULL AND p.farmer_id IS NOT NULL AND p.farmer_id <> s.farmer_id)
   OR (s.organization_id IS NOT NULL AND f.organization_id IS NOT NULL AND s.organization_id <> f.organization_id)
   OR (s.project_id IS NOT NULL AND f.project_id IS NOT NULL AND s.project_id <> f.project_id)
   OR (s.plot_id IS NOT NULL AND s.organization_id IS NOT NULL AND p.organization_id IS NOT NULL AND s.organization_id <> p.organization_id)
   OR (s.plot_id IS NOT NULL AND s.project_id IS NOT NULL AND p.project_id IS NOT NULL AND s.project_id <> p.project_id)
ORDER BY s.survey_id;

-- 4. Schema/template records missing organization ownership. A non-null
-- organization with NULL project is valid organization-wide scope and is omitted.
SELECT 'survey_schemas' AS source_table, schema_id AS record_id, version,
       organization_id, project_id, created_by, created_at
FROM survey_schemas
WHERE organization_id IS NULL
UNION ALL
SELECT 'marketplace_templates', template_id, version,
       organization_id, project_id, created_by, created_at
FROM marketplace_templates
WHERE organization_id IS NULL
ORDER BY source_table, record_id, version;

-- 5. Legacy mobile queue rows. Payloads are intentionally not emitted because
-- they may contain personal data; inspect payloads separately under controlled access.
SELECT
  queue_id,
  entity_type,
  entity_id,
  action,
  organization_id,
  project_id,
  actor_id,
  device_id,
  idempotency_key,
  status,
  created_at,
  updated_at
FROM sync_queue
WHERE organization_id IS NULL OR project_id IS NULL
ORDER BY queue_id;

-- 6. Unassigned audit rows. Actor identity is provenance, not ownership proof.
SELECT
  log_id,
  entity_type,
  entity_id,
  action,
  organization_id,
  project_id,
  actor_id,
  device_id,
  created_at
FROM audit_log
WHERE organization_id IS NULL OR project_id IS NULL
ORDER BY log_id;

-- 7. Summary counts by table and missing-scope dimension.
SELECT 'farmers' AS table_name,
       COALESCE(SUM(CASE WHEN organization_id IS NULL THEN 1 ELSE 0 END), 0) AS missing_organization,
       COALESCE(SUM(CASE WHEN project_id IS NULL THEN 1 ELSE 0 END), 0) AS missing_project
FROM farmers
UNION ALL
SELECT 'plots',
       COALESCE(SUM(CASE WHEN organization_id IS NULL THEN 1 ELSE 0 END), 0),
       COALESCE(SUM(CASE WHEN project_id IS NULL THEN 1 ELSE 0 END), 0)
FROM plots
UNION ALL
SELECT 'surveys',
       COALESCE(SUM(CASE WHEN organization_id IS NULL THEN 1 ELSE 0 END), 0),
       COALESCE(SUM(CASE WHEN project_id IS NULL THEN 1 ELSE 0 END), 0)
FROM surveys
UNION ALL
SELECT 'survey_schemas',
       COALESCE(SUM(CASE WHEN organization_id IS NULL THEN 1 ELSE 0 END), 0),
       COALESCE(SUM(CASE WHEN project_id IS NULL THEN 1 ELSE 0 END), 0)
FROM survey_schemas
UNION ALL
SELECT 'marketplace_templates',
       COALESCE(SUM(CASE WHEN organization_id IS NULL THEN 1 ELSE 0 END), 0),
       COALESCE(SUM(CASE WHEN project_id IS NULL THEN 1 ELSE 0 END), 0)
FROM marketplace_templates
UNION ALL
SELECT 'sync_queue',
       COALESCE(SUM(CASE WHEN organization_id IS NULL THEN 1 ELSE 0 END), 0),
       COALESCE(SUM(CASE WHEN project_id IS NULL THEN 1 ELSE 0 END), 0)
FROM sync_queue
UNION ALL
SELECT 'audit_log',
       COALESCE(SUM(CASE WHEN organization_id IS NULL THEN 1 ELSE 0 END), 0),
       COALESCE(SUM(CASE WHEN project_id IS NULL THEN 1 ELSE 0 END), 0)
FROM audit_log
ORDER BY table_name;
