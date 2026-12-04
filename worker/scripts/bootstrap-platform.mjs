#!/usr/bin/env node

/**
 * Platform bootstrap is intentionally disabled until a trusted Worker-bound
 * runner can create the foundation records with env.DB.batch([...]).
 *
 * Do not replace this guard with Wrangler D1 execute, BEGIN/COMMIT, or
 * sequential statements: those do not provide the required atomic batch.
 * Legacy operational rows must remain unassigned pending a reviewed backfill.
 */

const required = [
  'BOOTSTRAP_ORG_ID',
  'BOOTSTRAP_ORG_NAME',
  'BOOTSTRAP_ORG_SLUG',
  'BOOTSTRAP_USER_ID',
  'BOOTSTRAP_USER_NAME',
  'BOOTSTRAP_USER_EMAIL',
  'BOOTSTRAP_PROJECT_ID',
  'BOOTSTRAP_PROJECT_NAME',
];

for (const key of required) {
  if (!process.env[key]?.trim()) {
    console.error(`Missing required environment variable: ${key}`);
    process.exit(1);
  }
}

const role = process.env.BOOTSTRAP_USER_ROLE || 'OWNER';
if (!['OWNER', 'ADMIN'].includes(role)) {
  console.error('BOOTSTRAP_USER_ROLE must be OWNER or ADMIN');
  process.exit(1);
}

const target = process.env.D1_TARGET || 'agri-field-db';
const remote = (process.env.D1_REMOTE || 'false').toLowerCase() === 'true';
if (remote && process.env.BOOTSTRAP_REMOTE_CONFIRM !== 'I_HAVE_VERIFIED_THE_TARGET') {
  console.error('Remote bootstrap requires BOOTSTRAP_REMOTE_CONFIRM=I_HAVE_VERIFIED_THE_TARGET');
  process.exit(1);
}
if (remote && target === 'agri-field-db') {
  console.error('Refusing remote bootstrap against the configured agri-field-db target. Use a separately provisioned staging D1 database.');
  process.exit(1);
}

for (const key of ['BOOTSTRAP_ORG_ID', 'BOOTSTRAP_USER_ID', 'BOOTSTRAP_PROJECT_ID']) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(process.env[key])) {
    console.error(`${key} contains unsupported characters`);
    process.exit(1);
  }
}

const slug = process.env.BOOTSTRAP_ORG_SLUG.trim().toLowerCase();
if (!/^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/.test(slug)) {
  console.error('BOOTSTRAP_ORG_SLUG must be 3-64 chars: lowercase letters, numbers, and hyphens');
  process.exit(1);
}

console.error(
  'Bootstrap is disabled: an atomic D1 batch runner is required. ' +
  'Do not remove this guard or replace it with BEGIN/COMMIT or sequential D1 execute calls.',
);
process.exit(1);
