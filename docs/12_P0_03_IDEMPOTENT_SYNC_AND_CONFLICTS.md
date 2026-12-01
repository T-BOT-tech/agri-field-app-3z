# P0-03 — Idempotent Sync and Conflict Preservation

## Goal

Make authenticated offline sync safe to retry and make stale/concurrent writes observable instead of silently dropping them.

## Request contract

`POST /api/sync/ingest` requires:

- `Authorization: Bearer <JWT>`
- `X-Entity-Type: FARMER | PLOT | SURVEY | SCHEMA`
- `X-Project-ID: <project id>` (or `project_id` in the payload)
- `Idempotency-Key: <stable client event id>`

The idempotency key is required and limited to 200 characters.

## Processing order

1. Authenticate the caller.
2. Verify project ownership and write permission.
3. Validate entity-specific integrity (survey Merkle hash / plot GeoJSON).
4. Check `sync_events` for an existing idempotency key.
5. Resolve the current entity inside the authenticated tenant.
6. Compare the incoming version with the current version.
7. For a stale version, atomically record the event and a `conflicts` row and return `409`.
8. For a new/current write, atomically record the event, upsert the entity, mark the event `APPLIED`, and write an audit row.

## Replay behavior

A repeated idempotency key never re-applies the mutation. The Worker returns the original event result:

- `SUCCESS` / `200` for an applied event
- `CONFLICT` / `409` for a preserved conflict
- `RECEIVED` / `202` only if an event is observed in an intermediate state

## Conflict behavior

A stale incoming version (`incoming_version <= current_version`) is preserved in `conflicts` with:

- current entity payload/version
- incoming payload/version
- authenticated organization/project
- incoming sync event ID
- open resolution status

The operational entity is not overwritten.

## Atomicity

Applied events and conflicts use D1 batch execution so the sync event, entity mutation/conflict record, and audit record are committed together as one batch operation. The post-merge API does not rely on an independent second write to finalize an applied event.

## Deliberate scope boundary

P0-03 does not implement conflict-resolution UI, idempotency-key expiration, device registration, or a separate sync-events API. Those belong to the later operations/control-plane work.

## Plot geometry and conflict application

Plot sync and incoming-plot conflict application share the server-side geometry validator:

- The persisted `geometry_type` must match the GeoJSON type; supported types are `Point` and `Polygon`.
- Coordinates must be finite and within longitude/latitude bounds. Polygon rings must be closed, non-degenerate and non-self-intersecting; holes must be contained by the exterior ring and must not overlap.
- Polygon complexity is capped at 2,000 positions per feature. Antimeridian-crossing rings are explicitly rejected until geodesic topology handling is implemented.
- Polygon area is calculated from coordinates on the server; the client-supplied area is ignored. A Point requires a positive declared area below the existing 4-hectare polygon threshold.
- Plot conflict application requires an active farmer in the same organization/project when a farmer reference is present, and uses a version compare-and-set plus linked PLOT sync-event identity checks.
- The stored EUDR field is never accepted from an incoming snapshot. The existing geometry threshold warning is derived server-side and a trusted existing `FAIL` state is preserved. Geometry alone does not establish forest-cover or deforestation status; that assessment remains `UNKNOWN` unless an authoritative existing assessment is available.
- Plot row update, sync-event APPLIED transition, conflict APPLIED transition and audit insertion are submitted in one D1 batch.

## Survey conflict application remains intentionally disabled

Survey conflicts remain review-only. The current integrity contract is not yet sufficient for safe incoming-snapshot application:

- The current survey proof hashes only `plot_id`, `farmer_id`, `estimated_yield_kg`, `form_data_json`, and client `created_at`; it does not bind every persisted survey field (including schema identity/version, agent identity, GPS fields, confidence, duration, or photo manifest).
- The proof payload is concatenated without an unambiguous field encoding. Changing it in place would break compatibility with already-created offline surveys, so a versioned proof contract is required.
- Sync verifies the proof before it replaces `created_at` with server-controlled metadata. A later verifier cannot safely recompute the old proof from the stored snapshot alone.
- Sync checks that the exact schema version exists and that the authenticated operator is an active MANAGER/FIELD_AGENT in the project, but it does not validate every submitted form value against the schema's required fields, types, options, and constraints.
- Evidence is stored and reconciled independently from survey rows. Applying a survey snapshot must not overwrite, delete, or falsely claim to apply photo/evidence objects; `photo_manifest_json` is not currently a complete authoritative evidence-link contract.

Before implementing survey apply, complete these steps in order:

1. Introduce a versioned, canonical survey integrity envelope that binds every mutable survey field while preserving verification of legacy proof version 1 records.
2. Add backend validation against the exact stored schema version (required fields, types, options, bounds, and malformed JSON rejection).
3. Revalidate active same-project farmer, optional plot/farmer relationship, schema scope/version, and authenticated active operator at application time.
4. Define evidence references as immutable, separately scoped records; never apply an incoming manifest unless each reference is proven to belong to the same survey, organization, and project.
5. Define a narrow survey-field allowlist that preserves original attribution, creation metadata, evidence state, and server-owned fields.
6. Add version CAS and atomic survey update, linked sync-event APPLIED, conflict APPLIED, and audit transitions.
7. Add regression tests for legacy/new proof versions, tampering of each bound field, schema failures, removed/mismatched references, evidence integrity, authorization, stale versions, and concurrent application.
8. Only then expose the survey action in mobile Conflict Review.

Until these prerequisites pass Worker CI and the local D1 regression suite, SURVEY `APPLY_INCOMING` must continue returning `entity_apply_not_supported`.


## Versioned survey integrity proof

Survey sync now supports a versioned integrity proof without invalidating already-captured offline surveys:

- **Proof v1:** the existing unprefixed 64-character SHA-256 proof remains accepted using the exact legacy concatenation algorithm. It is retained only for backward compatibility with surveys already captured by older mobile clients.
- **Proof v2:** new mobile surveys use a self-identifying `v2:<sha256>` proof over a canonical JSON envelope containing survey ID, farmer/plot references, agent ID, exact schema ID/version, yield and harvest values, pest level, duration, form answers, confidence, photo manifest, and GPS coordinates/accuracy.
- Nested JSON object keys in `form_data_json` and `photo_manifest_json` are canonicalized; array order is preserved. Missing optional fields are represented as explicit nulls.
- The proof deliberately excludes server-owned tenancy, actor, device, sync lifecycle, timestamps, and server version. The server remains authoritative for these values; in particular, client `created_at` is replaced with the server receive timestamp after proof verification.
- V2 tampering returns HTTP 422 `tampered_data` with `proof_version: 2`; unknown proof encodings fail closed with `unsupported_proof_version`.
- The mobile survey form now emits v2 proofs. No schema migration is needed because the proof version is encoded in the proof string itself.

This closes the partial-field proof gap for new captures. It does not by itself complete schema-answer validation or evidence-object reconciliation; survey conflict application remains disabled until those separate controls are implemented.


### Server-side survey answer validation

- Sync resolves the exact `schema_id` + `schema_version` within the authenticated organization and organization-wide or same-project scope before accepting a survey.
- The server parses the schema and answer JSON, rejects malformed documents, duplicate/invalid field IDs, unsupported field types, unknown answer keys, missing required visible answers, and answers for fields hidden by `dependsOn`.
- Supported answer types are `text`, `number`, `select`, `boolean`, and `photo`. Numeric values must be finite JSON numbers and respect schema min/max; select values must match a published option; text/photo values must be strings and honor configured length bounds.
- The mobile survey form now normalizes number and boolean answers before serialization and proof generation, so the proof and schema validator operate on stable JSON types.
- Invalid schema/answers are rejected with HTTP 422 before any survey, sync-event, or audit write.
- Photo answers are still answer data, not proof that a separately uploaded evidence object exists. Evidence ownership and immutable reference validation remain a separate prerequisite for survey conflict application.


**Cryptographic scope:** v1/v2 are unkeyed SHA-256 integrity digests, not digital signatures or proof of device authorship. They detect a mismatch when the stored digest is retained independently, but a malicious client able to rewrite both the payload and digest can recompute it. Device-signed capture attestations or a server-issued challenge are a separate future control; the current digest must not be described as non-repudiation.


### Evidence metadata retry and provenance integrity

- Evidence metadata creation now treats an existing evidence ID as idempotent only when organization/project scope, entity type/ID, evidence type, and content hash match. A mismatched reuse returns HTTP 409 `evidence_id_conflict`.
- The organization-wide unique content-hash constraint is checked before insertion; reusing an existing hash under another evidence ID returns HTTP 409 `evidence_content_conflict`.
- Exact metadata retries return the existing evidence row and do not insert a second row or audit event. This permits safe recovery even if the referenced farmer was soft-deleted after the original evidence record was created.
- The mobile queue no longer treats arbitrary HTTP 409 responses as successful metadata creation. If the server confirms that the exact evidence row already has `uploaded_at`, the client marks the durable queue item UPLOADED without uploading the bytes a second time.
- Evidence records remain independently scoped by entity type/ID, organization and project. Survey conflict application must continue to preserve these rows and verify any future manifest references against them.
