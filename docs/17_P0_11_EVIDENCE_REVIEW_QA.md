# P0-11 — Evidence Review and QA Hardening

P0-11 strengthens the review boundary around evidence and conflict resolution before pilot use.

Covered: role-based evidence review, role-based conflict resolution, immutable reviewed evidence, single-resolution conflicts, and tenant/project-scoped audit entries.

Tests live in `worker/tests/evidence-review.test.js` and complement the existing evidence storage tests.

Production gate: the deployment owner must provision the configured `EVIDENCE` R2 bucket and verify the Worker binding. A pilot is not production-ready until the Worker deployment succeeds.
