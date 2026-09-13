# P0-08 — Provider-Neutral OIDC Boundary

## Status

Implemented as a provider-neutral boundary. No identity provider, client secret, issuer, audience, or production credential is hardcoded.

## Mobile

The mobile client now provides:

- deployment-configured issuer, client ID, redirect URI, audience, and scopes;
- Authorization Code + PKCE generation;
- OIDC discovery through `/.well-known/openid-configuration`;
- state and PKCE verifier protection in SecureStore;
- authorization redirect through the registered `agrifield://` scheme;
- authorization-code token exchange;
- access-token handoff into the existing `establishSession()` tenant/project boundary;
- optional refresh-token storage in SecureStore;
- terminal session cleanup of access token, refresh token, and active project.

Environment variables:

- `EXPO_PUBLIC_OIDC_ISSUER` — required
- `EXPO_PUBLIC_OIDC_CLIENT_ID` — required
- `EXPO_PUBLIC_OIDC_REDIRECT_URI` — required
- `EXPO_PUBLIC_OIDC_AUDIENCE` — optional but recommended
- `EXPO_PUBLIC_OIDC_SCOPES` — optional; defaults to `openid profile email`

## Worker

The Worker authentication boundary accepts the existing HS256 configuration for compatibility, but can now switch to an OIDC JWKS endpoint by setting:

- `OIDC_JWKS_URL`
- `JWT_ISSUER`
- `JWT_AUDIENCE`

When `OIDC_JWKS_URL` is configured, bearer tokens are verified with the provider's RSA `RS256` signing key selected by `kid`, with a short in-isolate JWKS cache. Issuer, audience, expiry, and not-before claims remain enforced.

## Production gate

Before production enablement, the deployment owner must select an OIDC provider and register the exact native redirect URI. Provider-specific SDK configuration is intentionally deferred so the repository does not invent credentials or identity infrastructure.

The Worker remains authoritative for tenant user status, organization status, and project authorization. A locally persisted project ID is never sufficient authorization.
