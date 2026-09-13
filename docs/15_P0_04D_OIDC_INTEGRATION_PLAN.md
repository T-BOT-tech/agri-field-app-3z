# P0-04D — OIDC Integration Plan

## Goal
Connect the mobile session boundary to a real OAuth/OIDC identity provider without creating a custom password or token-issuance system in the application.

## Required flow

1. Mobile starts the provider authorization flow using Authorization Code + PKCE.
2. Provider redirects back to the mobile app through a registered deep-link scheme.
3. Provider SDK/callback handler obtains an access token and, when applicable, a refresh token.
4. Mobile passes the access token to `establishSession()`.
5. Worker validates the token against the configured issuer/audience/JWKS contract.
6. Worker maps the token subject to the existing tenant user.
7. Mobile requests the authorized project list.
8. Only a server-returned active project can become the active local project.
9. Authenticated offline sync starts.

## Provider requirements

- OIDC discovery or equivalent issuer metadata
- JWKS endpoint and signing-key rotation
- Authorization Code + PKCE for native apps
- stable subject identifier
- explicit audience/issuer claims
- redirect URI/deep-link registration
- refresh-token strategy appropriate for native applications

## Security rules

- Never ship a client secret in the mobile app.
- Never add a local password database to the Worker for this flow.
- Never treat a locally persisted project ID as authorization.
- Store access/refresh credentials only in SecureStore.
- Clear credentials and active project on terminal authentication failure.
- Keep organization/project authorization authoritative on the Worker.

## Production gate

The provider cannot be hardcoded until the deployment owner selects the identity provider and supplies the corresponding issuer, audience, redirect scheme, and application/client identifiers through deployment configuration.
