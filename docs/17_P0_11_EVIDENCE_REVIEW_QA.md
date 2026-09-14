# P0-11 — Evidence Review and QA Hardening

P0-11 strengthens the review boundary around evidence and conflict resolution before pilot use.

## Covered behavior

- FIELD_AGENT and VIEWER cannot change evidence review status or resolve conflicts.
- REVIEWER can transition pending evidence to VERIFIED/REJECTED through the existing project-scoped API.
- Evidence status remains locked after review.
- REVIEWER can resolve an OPEN conflict.
- An already resolved conflict cannot be resolved again.
- Review and conflict decisions create tenant/project-scoped audit entries.

## Test strategy

`worker/tests/evidence-review.test.js` covers authorization, successful review, successful conflict resolution, audit writes, and second-resolution rejection. Existing evidence tests cover project/entity boundaries, SHA-256 validation, content-length enforcement, upload locking, and R2 provenance.

## Production gate

Application-level QA does not provision Cloudflare resources. Before production evidence capture, the deployment owner must provision the configured `EVIDENCE` R2 bucket and verify the Worker binding. A pilot is not production-ready until the Worker deployment succeeds.
