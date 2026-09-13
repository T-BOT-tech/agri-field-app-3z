# P0-09 — Evidence Storage Hardening

## Goal

Make field evidence a production-grade, tenant-isolated object store boundary rather than a generic model-artifact bucket.

## Implemented

- Dedicated `EVIDENCE` R2 binding in `worker/wrangler.toml`.
- `MODELS` remains separate for legacy/model artifacts.
- Evidence object keys are normalized under `evidence/{organization}/{project}/{evidence}/...`.
- Evidence metadata requires a canonical SHA-256 hash.
- Uploads require `Content-Length`, enforce a 25 MiB limit, and reject declared/received length mismatches.
- Worker computes SHA-256 before writing and refuses a hash mismatch.
- R2 objects receive provenance metadata: evidence ID, organization ID, project ID, and content hash.
- Uploads are allowed only while evidence is `PENDING`; reviewed evidence is immutable.
- DB records retain content type, content length, object ETag, and upload timestamp.
- Authenticated Worker-mediated downloads verify R2 provenance metadata and ETag when recorded.
- No public bucket URL or unsigned direct-download path is introduced.

## Deployment gate

Before production deployment, provision the R2 bucket named by the `EVIDENCE` binding and verify the Worker deployment has access to it. No cloud credentials or provider secrets are stored in the repository.

Existing databases must apply `worker/migrations/0002_evidence_storage_hardening.sql` before relying on the new evidence metadata columns. Fresh databases use the canonical columns in `worker/schema.sql`.

## Security boundary

The Worker remains the authorization boundary. Every evidence read/write is scoped to the authenticated organization and authorized project. Storage keys are server-normalized rather than trusted from the client.

## Next

P0-10 should connect mobile field capture to evidence metadata/upload, idempotent sync, review, and report generation end-to-end.
