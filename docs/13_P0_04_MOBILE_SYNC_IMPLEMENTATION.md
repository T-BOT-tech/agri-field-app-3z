# P0-04 — Mobile Sync Implementation

## Implementation checklist

1. Add persisted `idempotency_key` to the mobile `sync_queue` model.
2. Add secure token/session storage and expose `getAuthToken()` to `OfflineSyncManager`.
3. Persist the active project and expose `getProjectId()`.
4. Persist a stable device identifier and expose `getDeviceId()`.
5. Send the required Worker headers on every sync request.
6. Keep idempotency keys unchanged across retries.
7. Treat HTTP 409 as a durable conflict and expose the returned conflict ID/details to the UI.
8. Refresh authentication outside the sync loop when a token expires.
9. Add integration tests against the Worker contract before enabling production background sync.

## Safety rule
The mobile client must never send a caller-selected organization ID as an authorization source. Organization identity is derived by the Worker from the authenticated user.

## Current repository note
The existing mobile schema predates P0-02/P0-03 and does not yet persist tenant fields or an idempotency key. The next code change should migrate the local schema before changing the live sync loop, avoiding a partial rollout where older queue records can be retried with unstable identity.
