# P0-01B Legacy Ownership Mapping Contract

This contract records a human decision for each legacy row whose organization or
project ownership is incomplete or whose relationship signals need review. It is
an input to a read-only validator/dry-run only; it is not a backfill command.

## Required CSV columns

| Column | Rule |
|---|---|
| source_table | One of farmers, plots, surveys, survey_schemas, marketplace_templates, sync_queue, audit_log |
| source_record_id | Exact primary-key value, represented as text |
| target_organization_id | Required for ASSIGN; must identify an existing organization |
| target_project_id | Required for ASSIGN when assigning project-scoped data; may be blank for organization-wide `survey_schemas` and `marketplace_templates`; any supplied project must belong to the target organization |
| decision | ASSIGN, HOLD, or EXCLUDE |
| reviewer_id | Stable identity of the accountable human reviewer; never inferred from created_by/agent_id |
| reviewed_at | ISO-8601 timestamp including UTC offset |
| approval_ref | Traceable approval/ticket/minutes/evidence reference |
| reason | Human-readable rationale and evidence summary |

## Decision semantics

- ASSIGN proposes the explicit target organization/project. For `survey_schemas` and `marketplace_templates`, an organization-only assignment is valid and represents organization-wide scope. It does not mutate data.
- HOLD means ownership is unresolved; target IDs must be blank and the row remains unassigned.
- EXCLUDE means the row is intentionally excluded from this backfill scope; target IDs must be blank. Exclusion does not delete or alter the source row.

Every inventory candidate must have exactly one explicit decision. A mapping for a real source record that is not present in the ownership inventory is also rejected; this prevents accidentally widening the migration scope. Every source row may appear at most once. Unknown tables/records, duplicate mappings,
missing reviewer/evidence fields, malformed timestamps, nonexistent target IDs,
and project/organization mismatches are validation errors.

For ASSIGN, existing non-null ownership must either be absent or exactly match the
proposed target. Relationship validation must use the effective scope after applying
all ASSIGN decisions: a plot and its referenced farmer must agree; a survey must
agree with its farmer and optional plot, and that plot must belong to the same
farmer as the survey. Missing or contradictory references (including a plot with no farmer reference)
are not repaired by inference; they require HOLD or a separately documented
operator decision before any backfill can be considered.

Creator, actor, agent, device, linked-record scope, national ID, and payload contents
are not ownership proof. They may be reviewed under controlled access but cannot
generate an assignment automatically.

## Approval and execution gates

1. Generate the read-only inventory against a controlled review copy.
2. Populate this CSV from operator decisions; preserve the approval evidence.
3. Run the read-only validator/dry-run against a read-only database snapshot.
4. Resolve every validation error and review every proposed before/after row.
5. Independently approve the final mapping and dry-run report.
6. Only then design a separate transactional backfill with preconditions, audit
   evidence, rollback/recovery procedure, and post-write verification.
7. Production D1 access/backfill remains separately gated by explicit authorization.

The validator and tests do not connect to Cloudflare, and this contract alone does
not authorize any database mutation.
