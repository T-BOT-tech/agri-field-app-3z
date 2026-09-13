# P0-10 — End-to-End Field Capture Workflow

## Objective

Make the core field workflow explicit and testable without weakening the offline-first boundary:

`Agent session → Farmer → Plot/GPS → Survey → Evidence → Offline queue → Authenticated sync → QA/review → Report`

## Current implementation boundary

### Offline-first records

Farmer, plot, and survey records are created in the mobile Dync database. Dync owns the durable `sync_queue`; the existing sync manager sends authenticated project/device/idempotency headers and preserves conflicts instead of retrying them blindly.

The survey screen also generates the Merkle proof before inserting the survey record. If the marketplace is unreachable, the screen falls back to the bundled default survey schema.

### Evidence

Evidence metadata is created through the authenticated Worker API and then binary content is uploaded through the same tenant/project boundary. The Worker verifies the declared SHA-256 against the received bytes before writing to R2. P0-09 remains the production storage-hardening prerequisite.

`mobile/src/core/field-workflow.js` is the client orchestration boundary for this online evidence path. It does not invent credentials or bypass project authorization.

## Required field sequence

1. Authenticate through the selected OIDC provider.
2. Select a server-authorized active project.
3. Create/select a farmer locally.
4. Capture a GPS plot and validate its GeoJSON/area locally.
5. Save the plot locally with `PENDING` sync status.
6. Complete a survey against the farmer/plot and generate its Merkle proof.
7. Save the survey locally; Dync queues the record for sync.
8. Capture evidence and calculate its SHA-256 locally.
9. Create evidence metadata against the project/entity.
10. Upload evidence bytes when network/authentication are available; retry the same evidence ID rather than creating duplicates.
11. Run authenticated sync for queued operational records.
12. Worker validates tenant, project, idempotency, version, Merkle proof, and geometry rules.
13. Reviewer resolves evidence/conflicts through the review API.
14. Web operations consumes the same project-scoped APIs for dashboard/reporting.

## Offline rule

A field agent must be able to complete farmer, plot, and survey capture without network access. Evidence must not be represented as successfully uploaded when the binary has not reached the Worker/R2. Pending local evidence needs a durable retry record in the next evidence-queue iteration.

## Production acceptance gates

- Real OIDC provider selected and configured.
- Dedicated evidence R2 bucket provisioned and bound as `EVIDENCE`.
- Device-level auth/token-expiry/logout test passes.
- Offline capture with network disabled passes.
- Reconnect sync is idempotent and conflict-safe.
- Evidence hash mismatch is rejected.
- Evidence object metadata/ETag mismatch is rejected on download.
- Reviewer can resolve a conflict and change evidence status.
- Web dashboard reads the same authorized project data.
- Pilot run measures the north-star KPI: verified agricultural records per field-agent hour.

## Explicit non-goals

Do not add public evidence URLs, client-side authorization decisions, custom passwords, blockchain, or a large AI workflow as part of P0-10.
