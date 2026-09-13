# P0-02 Authentication and Tenant Boundary

## Contract

Every non-OPTIONS Worker route now follows:

`authenticate → resolve user → resolve organization → resolve project membership → authorize → validate → execute`

The Worker accepts a signed JWT in `Authorization: Bearer <token>`.

Required binding:

- `JWT_SECRET`

Optional bindings:

- `JWT_ISSUER`
- `JWT_AUDIENCE`

The JWT `sub` is resolved against the D1 `users` table. Organization membership and active status are read from D1; organization/project IDs in request payloads are never treated as proof of tenancy.

## Roles

Organization roles:

- OWNER / ADMIN: read, write, manage
- MANAGER: read, write
- FIELD_AGENT: read, write
- REVIEWER: read, review
- VIEWER: read

Project membership is additionally required for non-admin users.

## Project selection

Sync may supply `X-Project-ID` or `project_id` in its payload. That value only selects a project; the Worker verifies that the project belongs to the authenticated organization and that the user has the required project role.

## Security notes

- Do not commit `JWT_SECRET` or real tokens.
- JWT secrets must be configured through Cloudflare secrets/environment configuration.
- HS256 is an internal authentication abstraction, not an identity-provider integration. Before production onboarding, connect it to the chosen identity provider/token issuer or replace verification with that provider's JWKS/OIDC verification.
- Model downloads are authenticated but are not yet tenant-specific because model objects are global R2 artifacts.
- CORS remains permissive during this foundation phase; production web origins should be restricted before public launch.

## Transition to P0-03

P0-03 must make sync event processing idempotent and conflict-preserving. It should use the authenticated `organizationId`/`userId`, require an idempotency key, record the event in `sync_events`, and write a `conflicts` record instead of silently dropping stale data.
