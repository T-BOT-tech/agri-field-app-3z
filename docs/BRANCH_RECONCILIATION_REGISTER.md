# Repository Branch Reconciliation Register

**Snapshot:** 5 December 2026  
**Current main:** `835466025b889e7fcce4043166ac4caa7c187aba` (PR #28 merge). Historical-branch inventory counts below remain a dated comparison snapshot and must not be treated as current live counts.  
**Purpose:** preserve useful work, identify the active delivery path, and prevent obsolete branches from being merged merely because they contain commits absent from `main`.

## Operating rules

- `main` is the integration base.
- Keep one active PR per coherent delivery concern.
- Compare code, behavior, tests and domain ownership—not commit counts alone.
- A branch being behind by hundreds of commits is not by itself evidence that its unique work is useless.
- Do not cherry-pick old implementations wholesale. Extract a missing requirement or test only after proving it is not already represented in current code.
- No branch is deleted by this register. Deletion requires a separate explicit cleanup authorization after references, PRs, tags and unique work are checked.

## Active pull requests

| PR | Branch | Base | Status | Recommendation |
|---|---|---|---|---|
| #25 | `fix/p0-map-draft-lifecycle-20261205` | `main` | Open, draft; 22 ahead / 16 behind; seven-file diff; GitHub reports clean/mergeable | Keep open and draft. Automated tests pass, but native MapLibre, GPS/manual mapping and full offline field workflow still require Android validation. |


## Merged delivery branches

| Branch | PR | Result | Recommendation |
|---|---|---|---|
| `fix/p0-01-d1-migration-harness-20261201` | #24 | Merged to `main` as `30461f18b886d3442d8c91e1e33ac001d348b870` | Retain for audit/history for now; it is no longer a PR #25 dependency. |
| `fix/guard-production-worker-deploy-20261205` | #26 | Merged to `main` as `008ce29eedfd64ea3033c34bbc45a40a768c8798` | Retain for audit/history for now. Production deployment is manual-only and D1 migrations are separate. |
| `docs/refresh-implementation-evidence-20261205` | #27 | Merged to `main` as `8d6fdb4cf76af6a2dea96bc3ae76c3d0435b6c21` | Retain as the documentation/evidence checkpoint; its files are now part of `main`. |
| `docs/finalize-branch-register-20261205` | #28 | Merged to `main` as `835466025b889e7fcce4043166ac4caa7c187aba` | Retain as the final branch-register snapshot; this reconciliation update supersedes its stale counts. |

## Historical branches with no unique diff against main

The following refs compare as **zero commits ahead and zero changed files** against the snapshot base. They are stale references, not active delivery branches:

- `fix/p0-10b-mobile-ci`
- `p0-01-platform-foundation`
- `p0-02-auth-tenant`
- `p0-03-idempotent-sync`
- `p0-05-operational-api`
- `p0-06-evidence-conflicts-v2`
- `p0-07-web-operations`
- `p0-08-oidc-boundary`
- `p0-09-evidence-storage-hardening`
- `p0-10-e-evidence-queue-recovery`
- `p0-10b-evidence-capture-ui`
- `p0-10e-evidence-queue-recovery`
- `p0-11-evidence-qa-20260914`
- `p0-11-qa-review-hardening`
- `p0-11-qa-review-hardening-final`
- `p0-11-qa-review-hardening-final2`
- `p0-11-qa-review-hardening-final3`
- `p0-11-qa-review-hardening-final4`
- `p0-11-qa-review-hardening-final5`
- `p0-11-qa-review-hardening-final6`
- `p0-11-qa-review-hardening-tests`
- `p0-11-qa-review-hardening-tests2`
- `p0-11-qa-review-hardening-tests3`
- `p0-11-qa-review-hardening-tests4`

**Recommendation:** leave these untouched during delivery. They are candidates for later bulk deletion only after confirming no external automation, release reference or human dependency uses them.

## Historical branches with unique commits or changed files

These branches are divergent from `main`. Their ahead/behind figures and changed-file counts are not merge recommendations.

| Branch | Ahead / behind | Changed files | Recommendation |
|---|---:|---:|---|
| `fix/p0-07-web-ci` | 1 / 543 | 1 (backlog document) | Review whether its backlog content is already captured in the master plan; preserve any unique requirement, then mark as cleanup candidate. |
| `p0-04-mobile-sync` | 3 / 575 | 3 | Historical session/sync implementation. Inspect for unique requirements/tests only; do not merge the old implementation. |
| `p0-04c-auth-project` | 19 / 574 | 10 | Historical auth/project-session work. Current main already contains later auth/project boundaries; preserve only missing tests or requirements after review. |
| `p0-06-evidence-conflicts` | 8 / 573 | 6 | Older evidence/conflict implementation. Compare behavior with current Worker evidence/conflict paths; do not merge wholesale. |
| `p0-10-field-capture-e2e` | 6 / 518 | 5 | Older field-capture/FarmerForm implementation. Preserve relevant acceptance tests only; current implementation is newer. |
| `p0-10c-plot-survey-evidence` | 4 / 510 | 4 | Older plot/survey evidence and mapping implementation. Requirements/test ideas only; do not copy old MapView wholesale. |
| `p0-10c-plot-survey-evidence-clean` | 3 / 510 | 3 | Alternate snapshot of the same older work; compare against the main branch and the final branch before any extraction. |
| `p0-10c-plot-survey-evidence-final` | 32 / 510 | 32 | Historical delivery/doc branch; contains older mapping implementation. Do not merge wholesale. |
| `p0-10d-evidence-queue-hardening` | 2 / 509 | 1 (lifecycle tests) | Lifecycle behavior is represented by more extensive current tests; inspect once, then cleanup candidate. |
| `p0-11-evidence-qa-20260914b` | 2 / 504 | 2 | One of several QA snapshots; compare unique test cases with current evidence-review tests. |
| `p0-11-evidence-qa-20260914c` | 2 / 504 | 2 | Alternate QA snapshot; do not merge without a test-by-test gap review. |
| `p0-11-evidence-qa-20260914d` | 2 / 504 | 2 | Alternate QA snapshot; do not merge without a test-by-test gap review. |
| `p0-11-evidence-qa-20260914e` | 2 / 504 | 2 | Alternate QA snapshot; do not merge without a test-by-test gap review. |
| `p0-11-evidence-qa-20260914f` | 2 / 504 | 2 | Alternate QA snapshot; do not merge without a test-by-test gap review. |
| `p0-11-evidence-qa-20260914g` | 2 / 504 | 2 | Preserve its short QA document's R2 production-readiness reminder; check whether that reminder is already in the release gate before cleanup. |
| `v0/t-bot-tech-61e1d8f5` | 1 / 606 | 8 | Old web prototype branch. Keep out of the active delivery path; inspect for unique product requirements, not code reuse. |

## Duplicate branch refs

Several branch names point to the exact same commit and should be treated as aliases, not separate implementations:

- `p0-10c-plot-survey-evidence` and `p0-10c-plot-survey-evidence-pr` both point to `939bf9af0d6f6bc0605660db56310e98b5bc7cda`.
- `p0-11-qa-review-hardening` and its `-final`, `-final2` through `-final6`, and `-tests` through `-tests4` refs all point to `2a50509d5cff68eaf4915520a4ac19ab9ed0ba9b`.

## Recommended cleanup order

1. Keep `main` as the only integration base.
2. PR #27 and PR #28 are merged. Keep PR #25 draft until native Android acceptance gates pass.
3. Finish PR #25 and merge it with a merge commit once the device evidence and current-base CI are green. Its current comparison is 22 ahead / 16 behind; the changed-file diff remains seven files.
4. Review the unique historical branches in the table by requirement/test gap, not by implementation age or commit count.
5. After that review, request one explicit branch-cleanup approval and delete only the zero-diff/duplicate refs that are confirmed unused.
6. Do not merge historical P0 branches into `main` as a batch.

**Snapshot limitations:** this is a ref/diff inventory against the stated `main` SHA. Historical branch counts and zero-diff classifications were measured against the earlier inventory base, not recomputed after PR #28. The active PR #25 comparison is live as of 5 December 2026. This is not a full code-level review of every historical branch and does not establish that every old test or document is semantically redundant.
