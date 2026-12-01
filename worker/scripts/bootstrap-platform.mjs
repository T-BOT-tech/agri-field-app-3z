#!/usr/bin/env node

/**
 * Bootstrap the first organization, owner/admin user, and project.
 *
 * Safety rules:
 * - Requires every identity/name value via environment variables.
 * - Never guesses or backfills legacy farmers/plots/surveys.
 * - Defaults to local D1; remote execution requires an explicit confirmation.
 * - Inserts only; it never rewrites existing organization/user/project rows.
 * - Refuses to bootstrap over an existing platform foundation.
 * - Leaves legacy operational rows unassigned for a separately reviewed backfill.
 *
 * Required environment variables:
 *   BOOTSTRAP_ORG_ID
 *   BOOTSTRAP_ORG_NAME
 *   BOOTSTRAP_ORG_SLUG
 *   BOOTSTRAP_USER_ID
 *   BOOTSTRAP_USER_NAME
 *   BOOTSTRAP_USER_EMAIL
 *   BOOTSTRAP_PROJECT_ID
 *   BOOTSTRAP_PROJECT_NAME
 *
 * Optional:
 *   BOOTSTRAP_USER_ROLE=OWNER|ADMIN (default: OWNER)
 *   BOOTSTRAP_PROJECT_TYPE=AGRICULTURE (default: AGRICULTURE)
 *   D1_TARGET=agri-field-db (default: agri-field-db)
 *   D1_REMOTE=true (default: false)
 *   BOOTSTRAP_REMOTE_CONFIRM=I_HAVE_VERIFIED_THE_TARGET (required for remote)
 */

import { execFileSync } from 'node:child_process';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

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

function sqlString(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

function requiredId(value, name) {
  // IDs are application-generated opaque strings, but keep shell/operator mistakes out.
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(value)) {
    throw new Error(`${name} contains unsupported characters`);
  }
  return value;
}

const orgId = requiredId(process.env.BOOTSTRAP_ORG_ID, 'BOOTSTRAP_ORG_ID');
const userId = requiredId(process.env.BOOTSTRAP_USER_ID, 'BOOTSTRAP_USER_ID');
const projectId = requiredId(process.env.BOOTSTRAP_PROJECT_ID, 'BOOTSTRAP_PROJECT_ID');
const slug = process.env.BOOTSTRAP_ORG_SLUG.trim().toLowerCase();
if (!/^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/.test(slug)) {
  throw new Error('BOOTSTRAP_ORG_SLUG must be 3-64 chars: lowercase letters, numbers, and hyphens');
}

// Wrangler's D1 execute command does not expose D1Database.batch(). D1 rejects
// explicit BEGIN/COMMIT, while multi-statement exec is not an atomic batch.
// Fail closed until bootstrap is moved behind a trusted Worker binding that
// can execute the complete insert set with env.DB.batch([...]).
console.error('Bootstrap is disabled: an atomic D1 batch runner is required. Do not remove this guard or replace it with BEGIN/COMMIT or sequential D1 execute calls.');
process.exit(1);

const projectType = process.env.BOOTSTRAP_PROJECT_TYPE || 'AGRICULTURE';
const sql = `
BEGIN TRANSACTION;

-- Fail closed if a platform bootstrap has already been performed. Legacy
-- farmers/plots/surveys are intentionally allowed to remain unassigned.
INSERT INTO organizations (id, name, slug, status)
SELECT NULL, NULL, NULL, NULL
WHERE EXISTS (SELECT 1 FROM organizations)
   OR EXISTS (SELECT 1 FROM users)
   OR EXISTS (SELECT 1 FROM projects)
   OR EXISTS (SELECT 1 FROM project_members);

INSERT INTO organizations (id, name, slug, status)
VALUES (${sqlString(orgId)}, ${sqlString(process.env.BOOTSTRAP_ORG_NAME.trim())}, ${sqlString(slug)}, 'ACTIVE');

INSERT INTO users (id, organization_id, name, email, role, status)
VALUES (${sqlString(userId)}, ${sqlString(orgId)}, ${sqlString(process.env.BOOTSTRAP_USER_NAME.trim())}, ${sqlString(process.env.BOOTSTRAP_USER_EMAIL.trim().toLowerCase())}, ${sqlString(role)}, 'ACTIVE');

INSERT INTO projects (id, organization_id, name, project_type, status)
VALUES (${sqlString(projectId)}, ${sqlString(orgId)}, ${sqlString(process.env.BOOTSTRAP_PROJECT_NAME.trim())}, ${sqlString(projectType)}, 'ACTIVE');

INSERT INTO project_members (project_id, user_id, role, status)
VALUES (${sqlString(projectId)}, ${sqlString(userId)}, 'MANAGER', 'ACTIVE');

COMMIT;
`;

const args = ['exec', 'wrangler', 'd1', 'execute', target, '--command', sql];
if (remote) args.push('--remote');

console.log(`Bootstrapping platform foundation in D1 database: ${target} (${remote ? 'remote' : 'local'})`);
console.log(`Organization: ${orgId}; User: ${userId}; Project: ${projectId}`);

try {
  execFileSync('pnpm', args, { cwd: dirname(fileURLToPath(import.meta.url)) + '/..', stdio: 'inherit' });
  console.log('Bootstrap completed. Legacy operational rows were not modified or assigned. Run VERIFY_P0_01.sql and complete a reviewed ownership backfill before enabling tenant enforcement.');
} catch (error) {
  console.error('Bootstrap failed. No automatic legacy-data migration was attempted.');
  process.exit(error.status || 1);
}
