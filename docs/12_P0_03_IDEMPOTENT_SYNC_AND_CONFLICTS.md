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
