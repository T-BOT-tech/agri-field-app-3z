# Platform foundation bootstrap

This directory contains the **operator-controlled** bootstrap for P0-01B.

## Before running

1. Back up/export the target D1 database.
2. Confirm the target database name and environment.
3. Apply migrations first:

```bash
npx wrangler d1 migrations apply agri-field-db --remote
```

4. Run `worker/migrations/VERIFY_P0_01.sql` and inspect the results.
5. Do **not** guess an organization, user, project, or legacy-data mapping.

## Bootstrap the first tenant

From `worker/`, provide all required values explicitly. Example:

```bash
export BOOTSTRAP_ORG_ID=org_example
export BOOTSTRAP_ORG_NAME="Example Cooperative"
export BOOTSTRAP_ORG_SLUG=example-cooperative
export BOOTSTRAP_USER_ID=user_owner_001
export BOOTSTRAP_USER_NAME="Platform Owner"
export BOOTSTRAP_USER_EMAIL=owner@example.invalid
export BOOTSTRAP_USER_ROLE=OWNER
export BOOTSTRAP_PROJECT_ID=project_default
export BOOTSTRAP_PROJECT_NAME="Default Field Project"
export BOOTSTRAP_PROJECT_TYPE=general

node scripts/bootstrap-platform.mjs
```

The script defaults to the remote `agri-field-db`. For local development only, set:

```bash
export D1_REMOTE=false
```

You can select another configured D1 database with `D1_TARGET`.

## What the script does

It creates or safely re-activates exactly these records:

`organization → owner/admin user → project → project membership`

The operation is transactional. It does **not** create or modify farmers, plots, surveys, evidence, or other legacy operational records.

## After bootstrap

Run `VERIFY_P0_01.sql` again. The expected bootstrap checks are:

- organization/user/project records have an organization ID
- the owner/admin belongs to the organization
- the initial user is a member of the project
- no unexpected legacy rows were backfilled
- no duplicate sync idempotency keys exist
- no duplicate evidence hashes exist

Only after these checks pass should tenant-aware authentication and authorization be enabled in P0-02.
