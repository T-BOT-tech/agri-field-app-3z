# P0-01 Database Migration Plan

## Objective

Establish the minimum multi-tenant and provenance foundation for the agricultural field platform without replacing the existing offline-first data model.

## Implemented migration

`worker/migrations/0001_platform_foundation.sql`

The migration adds:

- `organizations` — SaaS security boundary.
- `users` — organization-scoped identities and top-level roles.
- `projects` — operational boundary inside an organization.
- `project_members` — project-level access.
- tenant/provenance columns on existing farmer, plot, survey, schema, template, sync, and audit records.
- `sync_events` — server-side idempotency/event ledger.
- `conflicts` — preserved competing writes for later review.
- `evidence` — first-class evidence metadata while binary objects remain in R2.
- tenant and operational indexes.

## Backward-compatibility rule

The migration deliberately leaves the new organization/project columns nullable on legacy operational tables. Existing records must not be guessed into a tenant.

Before production tenant enforcement is enabled:

1. Create or identify the owning organization.
2. Create or identify the owning project.
3. Backfill legacy farmer records.
4. Backfill plots and surveys from their existing relationships.
5. Verify counts and orphan records.
6. Only then introduce NOT NULL/tenant enforcement in a later migration.

## Sync implications

The existing mobile queue can continue to operate while the backend moves to authenticated sync. New sync events should carry:

- `sync_event_id`
- `idempotency_key`
- `organization_id`
- `project_id`
- `actor_id`
- `device_id`
- `entity_type`
- `entity_id`
- `operation`
- `client_version`
- payload

Retries with the same idempotency key must resolve to the same server-side event rather than creating duplicate writes.

## Important implementation constraint

Do not change the mobile database schema to require organization/project fields until the authentication/bootstrap flow can reliably provide them offline. The mobile app must remain usable offline during the transition.

## Next migration gates

### P0-01B — bootstrap and verification

- Add an explicit bootstrap command/script.
- Detect whether D1 contains legacy rows.
- Create the initial organization/project only with operator intent.
- Backfill related records.
- Verify farmer → plot → survey ownership consistency.

### P0-02 — authentication and tenant middleware

Request flow must become:

`authenticate → resolve user → resolve organization → resolve project membership → authorize → validate → execute`

No client-supplied organization/project ID is trusted by itself.

### P0-03 — authenticated idempotent sync

Replace the current trust-based ingest path with authenticated, tenant-scoped, idempotent event processing and explicit conflict preservation.


## Migration compatibility test gate (2026-12-01)

A read-only audit identified two distinct schema paths:

- `worker/schema.sql` is the canonical schema for a fresh D1 database.
- `worker/migrations/0001_platform_foundation.sql` and `0002_evidence_storage_hardening.sql` are an upgrade chain for the historical pre-platform schema.

They must not be combined. The legacy migration chain cannot initialize an empty database because `0001` alters legacy operational tables such as `farmers`; applying the chain after the current canonical schema also fails because tenant and evidence metadata columns already exist.

The SQLite compatibility harness is in `worker/tests/migrations/`. Run it with:

```sh
pnpm run test:migrations
```

It checks legacy upgrade/data preservation, the canonical fresh-schema path, and the two unsupported combinations. The harness does not contact Cloudflare, inspect remote migration history, or validate Wrangler's remote migration runner. Production migrations and deployment remain blocked pending independent verification of the actual D1 state and Wrangler-level disposable-database coverage.


## Wrangler local-D1 validation gate

The second test layer runs with `pnpm run test:d1:migrations`. It uses the
repository-pinned Wrangler CLI and isolated temporary local D1 stores. The
historical schema is upgraded through Wrangler's migration runner; the
canonical `worker/schema.sql` is tested as a separate fresh-install path.
SQL CHECK constraints validate representative legacy data and expected schema
elements. An empty local database is expected to reject the legacy migration
chain.

Every command explicitly uses `--local`; the runner rejects remote mode and
removes Cloudflare API credentials from its subprocess environment. This is
disposable local validation only. It does not inspect or migrate production D1
and does not authorize deployment.


## P0-03 — tenant-scoped idempotency and concurrent writes

Migration `0003_sync_event_tenant_idempotency.sql` rebuilds the legacy
`sync_events` table and replaces global idempotency-key uniqueness with a
unique organization/project/key scope. The canonical fresh schema uses the
same scoped uniqueness rule.

Sync replay lookup is scoped by the authenticated organization and authorized
project. Entity upserts now include a version predicate so a request cannot
overwrite a row that has already advanced beyond its incoming version. A
zero-change conditional upsert is preserved as a conflict event.

The migration compatibility suite verifies same-key reuse across tenants and
projects, and rejects duplicate reuse inside one tenant/project scope. Worker
tests cover replay scoping and a simulated concurrent version winner. These
checks are local tests only; they do not inspect production D1.


## P0-01B — bootstrap and verification progress

The initial bootstrap script was found to use SQL `BEGIN TRANSACTION` and
`COMMIT`, which D1 rejects. Wrangler's D1 execute command does not expose the
Worker binding's atomic `DB.batch([...])` API. The script now fails closed before
executing any SQL until a trusted Worker-binding batch runner is implemented and
tested. Do not remove this guard or replace it with sequential D1 execute calls.

Legacy farmer/plot/survey rows remain unassigned. The read-only
`worker/tests/migrations/VERIFY_P0_01.sql` reports the tenant-scoped sync index and
farmer/plot/survey ownership mismatches in addition to unassigned-row counts.

**P0-01B is not complete.** The bootstrap batch runner, operator-reviewed ownership
mapping, dry-run report, transactional backfill logic, and post-backfill
count/orphan/relationship verification remain outstanding. No production database
has been inspected or modified.

## P0-02 — authentication and project authorization progress

The request pipeline authenticates the bearer token, resolves an active user and
organization from the database, and checks project status and membership before
project-scoped operations. JWT validation now requires an integer, unexpired
`exp` claim and rejects malformed `nbf` claims.

Schema and template reads are restricted to organization-wide records when no
project is selected; when a project is selected, the caller must have project read
access and receives only organization-wide plus that project's records.

Regression coverage now includes JWT temporal claims, project membership checks,
and schema/template project scoping. Continue auditing every route and role mapping
before treating P0-02 as fully closed.


## P0-01B — read-only ownership inventory

The row-level inventory report is available at
`worker/tests/migrations/P0_01B_OWNERSHIP_INVENTORY.sql`. Run it only against a
review copy or explicitly selected local/staging database after the foundation
schema exists. It lists unassigned farmers, plots, surveys, schemas/templates,
legacy sync-queue rows, and audit rows; it also surfaces farmer/plot/survey
relationship and scope mismatches. Payload JSON and national-ID values are not
printed in the report.

The report is strictly read-only. Existing relationships, creator IDs, agent IDs,
and device IDs are review signals only; none is treated as proof of tenant
ownership. No row may be assigned until an operator-approved mapping exists.
The report does not perform a backfill and does not authorize production D1 access.


## P0-01B — operator-reviewed mapping contract (implemented; exact-head CI passed)

The explicit mapping contract is documented in
`docs/P0_01B_OWNERSHIP_MAPPING_CONTRACT.md`. The CSV template is
`worker/tests/migrations/ownership_mapping_template.csv`; the read-only
validator is `worker/scripts/validate_ownership_mapping.py`.

The validator requires reviewer identity, timezone-aware review timestamp,
approval reference and reason; rejects duplicate/unknown records, unsupported
entity types, invalid organization/project targets, existing-scope conflicts,
and farmer/plot/survey relationship mismatches. It opens the supplied SQLite
snapshot read-only and emits a JSON report with `mutations_performed: 0`.
Regression tests are included in the existing Python migration test discovery.

This is a contract/validation increment only. No operator mapping has been
approved, no backfill SQL has been added, and no source rows or production D1
records have been modified. The next gate is exact-head CI plus review of the
validator against representative fixture cases. A separate transactional
backfill design remains blocked until real ownership decisions and dry-run
approval exist.


## Cloudflare Worker deployment configuration

The Worker package is `@agri-field/worker` and its Wrangler configuration is
`worker/wrangler.toml`. Use the root command `pnpm run deploy:worker`; Cloudflare
Workers Builds must not invoke bare `npx wrangler deploy` from the monorepo root.
See `docs/WORKER_DEPLOYMENT.md` for the required build configuration and
independent exact-commit deployment verification. Dashboard settings and a
successful Cloudflare build have not yet been verified.
