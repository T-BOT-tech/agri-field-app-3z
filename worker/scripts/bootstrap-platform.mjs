#!/usr/bin/env node

/**
 * Bootstrap the first organization, owner/admin user, and project.
 *
 * Safety rules:
 * - Requires every identity/name value via environment variables.
 * - Never guesses or backfills legacy farmers/plots/surveys.
 * - Uses wrangler D1 execute so the operator chooses the target database.
 * - Refuses to run when required values are missing.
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
 *   BOOTSTRAP_PROJECT_TYPE=general (default: general)
 *   D1_TARGET=agri-field-db (default: agri-field-db)
 *   D1_REMOTE=true (default: true; set false for local development)
 */

import { execFileSync } from 'node:child_process';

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
const remote = (process.env.D1_REMOTE || 'true').toLowerCase() !== 'false';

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

const projectType = process.env.BOOTSTRAP_PROJECT_TYPE || 'general';
const sql = `
BEGIN TRANSACTION;

INSERT INTO organizations (id, name, slug, status)
VALUES (${sqlString(orgId)}, ${sqlString(process.env.BOOTSTRAP_ORG_NAME.trim())}, ${sqlString(slug)}, 'ACTIVE')
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  slug = excluded.slug,
  status = 'ACTIVE',
  updated_at = CURRENT_TIMESTAMP;

INSERT INTO users (id, organization_id, name, email, role, status)
VALUES (${sqlString(userId)}, ${sqlString(orgId)}, ${sqlString(process.env.BOOTSTRAP_USER_NAME.trim())}, ${sqlString(process.env.BOOTSTRAP_USER_EMAIL.trim().toLowerCase())}, ${sqlString(role)}, 'ACTIVE')
ON CONFLICT(id) DO UPDATE SET
  organization_id = excluded.organization_id,
  name = excluded.name,
  email = excluded.email,
  role = excluded.role,
  status = 'ACTIVE',
  updated_at = CURRENT_TIMESTAMP;

INSERT INTO projects (id, organization_id, name, project_type, status)
VALUES (${sqlString(projectId)}, ${sqlString(orgId)}, ${sqlString(process.env.BOOTSTRAP_PROJECT_NAME.trim())}, ${sqlString(projectType)}, 'ACTIVE')
ON CONFLICT(id) DO UPDATE SET
  organization_id = excluded.organization_id,
  name = excluded.name,
  project_type = excluded.project_type,
  status = 'ACTIVE',
  updated_at = CURRENT_TIMESTAMP;

INSERT INTO project_members (project_id, user_id, role, status)
VALUES (${sqlString(projectId)}, ${sqlString(userId)}, 'MANAGER', 'ACTIVE')
ON CONFLICT(project_id, user_id) DO UPDATE SET
  role = 'MANAGER',
  status = 'ACTIVE';

COMMIT;
`;

const args = ['d1', 'execute', target, '--command', sql];
if (remote) args.push('--remote');

console.log(`Bootstrapping platform foundation in D1 database: ${target} (${remote ? 'remote' : 'local'})`);
console.log(`Organization: ${orgId}; User: ${userId}; Project: ${projectId}`);

try {
  execFileSync('npx', ['wrangler', ...args], { stdio: 'inherit' });
  console.log('Bootstrap completed. Run VERIFY_P0_01.sql before enabling tenant enforcement.');
} catch (error) {
  console.error('Bootstrap failed. No automatic legacy-data migration was attempted.');
  process.exit(error.status || 1);
}
