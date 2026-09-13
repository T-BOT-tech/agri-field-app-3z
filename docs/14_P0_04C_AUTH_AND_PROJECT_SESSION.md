# P0-04C — Mobile Authentication and Project Session

## Purpose

Establish the mobile security boundary needed before field data can be synchronized into the organization/project tenant.

## Implemented

- Worker authentication is required before protected API access.
- `GET /api/auth/me` returns the authenticated user and organization context.
- `GET /api/v1/projects` returns only active projects authorized for the authenticated organization.
- Mobile access tokens are stored in Expo SecureStore rather than AsyncStorage.
- The active project is persisted only after the server confirms that the authenticated user can access it.
- `OfflineSyncManager` receives the authenticated token, project ID, and stable device ID through providers.
- Background sync does not start when authentication/project context is missing.
- HTTP 401 clears the local auth/project session and pauses sync.

## Authentication boundary

The Worker does **not** issue passwords or invent a local credential protocol. JWT issuance belongs to the selected OIDC/OAuth identity provider. The mobile app's provider adapter must obtain an access token and pass that token to `establishSession()`.

Before production onboarding, configure the Worker JWT verification against the chosen provider's JWKS/OIDC claims and validate issuer, audience, subject mapping, and key rotation behavior.

## Project selection contract

1. Obtain an access token from the identity provider.
2. Store it in SecureStore.
3. Call `/api/auth/me`.
4. Call `/api/v1/projects`.
5. Select a returned active project.
6. Persist the selected project ID.
7. Start authenticated offline sync.

A project ID supplied by the client is never trusted merely because it is locally stored; the server response is authoritative.

## Test coverage

`mobile/src/core/auth-client.test.js` covers:

- bearer-token propagation
- 401/session-expiry handling
- authorized project persistence
- rejection of an unauthorized project without persistence

## Remaining production gate

Add the concrete OIDC provider integration and callback/deep-link configuration after the provider is selected. Then run device-level authentication, token-expiry, logout, offline queue, and authenticated sync tests before enabling production tenants.
