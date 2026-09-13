# P0-04 — Mobile Sync Contract

This document defines the mobile contract for the authenticated, idempotent Worker sync endpoint.

## Required headers
- `Authorization: Bearer <JWT>`
- `X-Entity-Type`
- `X-Project-ID`
- `Idempotency-Key`
- optional `X-Device-ID`

The Worker remains authoritative for organization and project authorization.

## Retry
Network and transient failures return items to `PENDING` with exponential backoff. HTTP 409 is a durable conflict and is not blindly retried. HTTP 401/403 requires refreshed authentication context rather than invented credentials.

## Idempotency
A persisted queue item's `idempotency_key` must remain stable across retries. Legacy rows without a key may derive one from their stable `queue_id` until the local schema is migrated.

## Conflict handling
The Worker preserves stale writes in `conflicts`; mobile records the 409 response and marks the queue item `FAILED` so a future conflict-resolution UI can act without blind replay.

## Boundary
Token issuance, device enrollment, connectivity detection, and conflict-resolution UI are separate follow-up work.
