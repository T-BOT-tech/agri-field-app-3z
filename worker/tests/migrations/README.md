# D1 migration compatibility tests

Run from the repository root:

```sh
pnpm run test:migrations
```

The test suite executes the checked-in SQLite SQL using Python's standard-library
`sqlite3` module. D1 uses SQLite, so this validates SQL syntax and the schema
compatibility paths without connecting to Cloudflare or requiring credentials.

## Starting states covered

| Starting state | Expected result |
|---|---|
| Historical pre-platform schema | `0001_platform_foundation.sql`, `0002_evidence_storage_hardening.sql`, then `0003_sync_event_tenant_idempotency.sql` succeeds |
| Empty database | Applying `0001` fails because the legacy operational tables do not exist |
| Current canonical `worker/schema.sql` | Fresh schema initializes successfully; applying `0001` or `0002` afterward fails on duplicate columns |

The legacy fixture is based on `worker/schema.sql` at commit
`38dce9d36d8084865026a2a4d7833e08f3db3e89`, before the platform foundation.
The upgrade test inserts representative farmer, plot, and survey records and
checks that the migration preserves them. It also checks that legacy tenant
ownership remains NULL, as required by
`docs/10_P0_01_DATABASE_MIGRATION_PLAN.md`.

## Important limitations

These tests do **not**:
- connect to a Cloudflare account or inspect the production D1 database;
- exercise Wrangler's migration-history table or remote migration runner;
- prove that a partially interrupted remote migration is recoverable;
- authorize applying migrations to production.

The current repository has two distinct schema paths: `worker/schema.sql` is
the canonical fresh-database schema, while `worker/migrations/*.sql` upgrades
the historical pre-platform schema. Do not combine them. The migration chain
is not a valid bootstrap for an empty database, and the canonical schema must
not be followed by migrations `0001` or `0002`.

Production migration and deployment remain blocked until the real D1 starting
state and migration history are independently verified. The repository also
has a Wrangler local-D1 harness for isolated legacy-upgrade and fresh-schema
paths; that local validation does not inspect or authorize changes to production D1.

## Survey evidence lifecycle SQL regression

The Python SQLite suite also executes the survey photo-manifest review and
conflict-application guard predicates against real SQLite/JSON1 tables. It
covers both possible race orderings: a committed survey reference prevents a
later evidence rejection, while a rejection committed first prevents the
survey compare-and-set from applying. It also checks that malformed historical
manifest JSON cannot make the review predicate throw. These tests exercise the
database predicates directly; the Worker handler's R2 byte/provenance checks
remain covered by the Vitest suite.

The suite additionally executes the four ordered survey-conflict batch
statements (survey CAS, sync-event transition, conflict resolution, and audit
insert) in a SQLite transaction. It checks the successful state and simulates
an audit-insert failure to verify that all preceding mutations roll back. This
validates the SQL ordering and rollback expectations against SQLite; the
Wrangler local-D1 harness remains the separate check against Wrangler's D1
runtime.

## Wrangler local-D1 integration harness

Run from the repository root:

```sh
pnpm run test:d1:migrations
```

This invokes the repository-pinned Wrangler CLI against isolated temporary local
D1 stores. It seeds the historical schema fixture, applies the checked-in
migration chain through Wrangler's own migration runner, and uses SQL CHECK
constraints to fail if legacy records, nullable tenant ownership, foundation
tables, or evidence metadata are incorrect. A separate local D1 is initialized
from canonical `worker/schema.sql` and checked independently. An empty local
D1 is expected to reject the legacy migration chain.

Every Wrangler command is explicitly local. The runner rejects remote mode,
removes Cloudflare API credentials from the child environment, uses temporary
persistence directories, and deletes them on exit. It does not connect to or
modify remote D1. The Python SQLite tests remain the faster lower-level layer;
neither test layer proves production D1 state.

## Isolated D1 runtime integrity checks

Run from the repository root:

```sh
pnpm run test:d1:runtime
```

This suite uses the repository-pinned Miniflare/workerd D1 binding and an
isolated in-memory database. It exercises SQLite JSON1 manifest lookup through
the D1 prepared-statement API and verifies that a failing `DB.batch()` rolls
back preceding mutations when an audit insert fails. It does not contact
Cloudflare or use remote D1 credentials.

The evidence rejection predicate is exported from
`worker/lib/evidence-review-sql.js` and imported by both the production
evidence handler and this runtime test, so the JSON1 guard under test is the
same SQL used by the handler. The runtime test also executes the complete
four-statement production survey-conflict batch builder shared with the Worker
handler. It covers successful state transitions and an injected final audit
insert failure that must roll back survey, sync-event, conflict, and audit state.

The production survey-conflict batch builder is shared by the handler and Miniflare runtime test. The runtime test executes the actual four-statement D1 batch and asserts all resulting state transitions and the audit record.

## Operator-reviewed ownership mapping (read-only)

The contract and required CSV columns are defined in
`docs/P0_01B_OWNERSHIP_MAPPING_CONTRACT.md`. Start from
`worker/tests/migrations/ownership_mapping_template.csv`; each row must include
a source table/key, explicit decision, target scope for ASSIGN, reviewer identity,
timezone-aware review timestamp, approval reference, and reason.

Validate a mapping against a local review snapshot with:

```sh
python3 worker/scripts/validate_ownership_mapping.py \
  --database /path/to/review-snapshot.sqlite \
  --mapping /path/to/approved-ownership-mapping.csv
```

The validator opens SQLite with `mode=ro` and `PRAGMA query_only=ON`. It checks
supported entity types and exact record keys, duplicate/unknown records, required
review evidence, target organization/project existence and consistency, conflicts
with existing scope, and farmer/plot/survey relationship scope after proposed
assignments. It also reconciles every row surfaced by the seven inventory sections:
each candidate must have exactly one explicit ASSIGN, HOLD, or EXCLUDE decision.
Unmapped candidates are listed in the JSON report and make the dry-run invalid.
Mappings for real records outside the inventory are also rejected, so the CSV
cannot silently widen the migration scope. The report includes per-table candidate
counts, unmapped and extraneous record keys, ASSIGN/HOLD/EXCLUDE counts by table,
and hypothetical before/after ownership counts. These counts are simulations only:
ASSIGN changes the reported hypothetical scope, while HOLD and EXCLUDE preserve
the current scope. No source rows are updated, and the report always states zero
mutations.

For `survey_schemas` and `marketplace_templates`, a non-null organization with a
null project is valid organization-wide scope. Such rows are not ownership-review
candidates; only rows missing an organization require an explicit mapping decision.
Their counts mark organization-wide rows as complete while retaining
`missing_project` as a raw diagnostic count.
For other tables, complete scope requires both organization and project IDs.
The report identifies this distinction with `project_optional` per table.

It does not connect to Cloudflare and is not a backfill tool.

For `survey_schemas`, use `schema_id@version` as `source_record_id`; for
`sync_queue` and `audit_log`, use the numeric primary key as text. Project ID
may be blank for organization-wide schema/template records only. For all other
ASSIGN rows it is required.

The Python migration test discovery command also runs
`test_ownership_mapping.py`. Coverage includes valid related assignments,
organization-wide schema/template scope, explicit ASSIGN/HOLD/EXCLUDE decisions
across all seven inventory tables, cross-org project rejection, duplicate and
unknown records, relationship mismatches, timezone validation, and byte-for-byte
proof that the source database remains unchanged after valid and invalid dry-runs.
Passing tests validate the local read-only contract only; they do not approve any
real ownership mapping.


### Migration 0006 — applied conflict resolution

Migration 0006 rebuilds the conflicts table with all existing columns and rows preserved while extending the resolution-state constraint to include `APPLIED`. It does not auto-resolve existing conflicts. The canonical `worker/schema.sql` uses the same allowed-state set.
