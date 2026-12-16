const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const apiToken = process.env.CLOUDFLARE_API_TOKEN;
const databaseId = process.env.STAGING_D1_DATABASE_ID;
const mode = process.argv[2];

if (!accountId || !apiToken || !databaseId) {
  throw new Error('CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN and STAGING_D1_DATABASE_ID are required');
}
if (!['preflight', 'verify'].includes(mode)) {
  throw new Error('Usage: node assert-staging-migration.mjs <preflight|verify>');
}

const before = [
  '0001_platform_foundation.sql',
  '0002_evidence_storage_hardening.sql',
  '0003_sync_event_tenant_idempotency.sql',
  '0004_optional_farmer_registration.sql',
  '0005_farm_operations_domain.sql',
  '0006_applied_conflict_resolution.sql',
];
const target = '0007_work_operations_domain.sql';
const expected = mode === 'preflight' ? before : [...before, target];

const response = await fetch(
  `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`,
  {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ sql: 'SELECT name FROM d1_migrations ORDER BY name' }),
  },
);
const payload = await response.json();
if (!response.ok || payload.success !== true) {
  throw new Error(`Cloudflare D1 migration query failed: ${JSON.stringify(payload.errors || payload)}`);
}

const rows = Array.isArray(payload.result)
  ? payload.result.flatMap((item) => Array.isArray(item.results) ? item.results : [])
  : [];
const applied = rows.map((row) => row.name).sort();
const expectedSorted = [...expected].sort();

if (JSON.stringify(applied) !== JSON.stringify(expectedSorted)) {
  throw new Error(
    `Refusing to continue: staging migration state is unexpected. Mode=${mode}; applied=${JSON.stringify(applied)}; expected=${JSON.stringify(expectedSorted)}`,
  );
}

console.log(
  mode === 'preflight'
    ? `Preflight passed: only ${target} is expected to be pending.`
    : `Verification passed: ${target} is applied and the staging schema is at the expected version.`,
);
