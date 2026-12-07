# Authentication Provider Proof of Concept — Logto vs ZITADEL

**Status:** Evaluation only  
**Date:** 2026-12-06  
**Target:** Agri Field Expo Android application  
**Hosting preference:** Managed cloud for both candidates  
**Baseline:** `fix/p0-map-draft-lifecycle-20261205` at `a8711090a8ea5e36f1a42a1737de02841852a5ac`

## 1. Purpose and non-goals

Evaluate Logto Cloud and ZITADEL Cloud side by side against the existing provider-neutral OIDC boundary. Select a provider only after the same Android and Worker acceptance tests pass.

This proof of concept MUST NOT:
- change production authentication configuration or production Worker secrets;
- change production issuer, audience, JWKS URL, signing keys or redirect registration;
- migrate, delete, relink or modify existing user accounts;
- change production database records, D1 schema/data, or production deployments;
- place client secrets, private keys, refresh tokens or service credentials in the mobile bundle or repository;
- replace the current OIDC client or add a vendor SDK to the production app before evaluation is approved.

No vendor is selected by this document. Logto and ZITADEL are test candidates only.

## 2. Existing Agri Field baseline (repository inspection)

The baseline already contains:
- provider-neutral OIDC configuration via `EXPO_PUBLIC_OIDC_ISSUER`, `EXPO_PUBLIC_OIDC_CLIENT_ID`, `EXPO_PUBLIC_OIDC_REDIRECT_URI`, optional audience and scopes;
- Authorization Code + PKCE with state and verifier held in Expo SecureStore;
- OIDC discovery and token exchange in `mobile/src/core/oidc-client.js`;
- token handoff to `establishSession()` in `mobile/src/core/auth-client.js`;
- access and refresh token storage in Expo SecureStore;
- Worker RS256/JWKS verification configuration documented as `OIDC_JWKS_URL`, `JWT_ISSUER`, and `JWT_AUDIENCE`;
- server-authoritative user, organization and project authorization;
- local demo seed data and a demo-session path in `mobile/index.js`.

The current sign-in screen only exposes the demo entry point when `EXPO_PUBLIC_DEMO_MODE=true` is compiled into the build. The demo EAS profile sets this variable; the regular preview profile does not. The observed sign-in screen without a demo button is therefore consistent with a non-demo build.

### Baseline gaps to test, not assume solved

- The POC branch now requests `offline_access` by default, validates the discovered issuer/JWKS metadata, exchanges stored refresh tokens, persists rotated refresh tokens in SecureStore, shares concurrent refresh attempts, retries an API request once after a 401, and performs best-effort refresh-token revocation on logout while always clearing local credentials. The Worker refreshes JWKS once when a token presents an unknown `kid`, then fails closed if the key remains unavailable. Latest automated CI evidence: mobile 18 files / 119 tests passed; Worker 17 files / 193 tests passed, including D1 migration/runtime checks. Android demo APK build and physical-device authentication testing remain pending.
- Callback handling, cold-start redirects, cancellation, error responses and replay resistance need device testing.
- Provider access-token format, issuer, audience, signing algorithm and JWKS behavior must match the Worker verifier.
- Organization identity in the provider must map to Agri Field's own user and organization membership; provider organization membership must not become project authorization.
- Demo sync isolation must be tested under interrupted/background lifecycle conditions, not inferred only from the demo UI.

## 3. Candidate cloud environments

Create one isolated development tenant/project per provider:
- Logto Cloud development tenant, dedicated native public application.
- ZITADEL Cloud development instance/organization/project, dedicated native public application.

Use separate development redirect URIs and development-only client IDs. Use a non-production Worker/API environment and synthetic users, organizations and projects. Do not point either provider at production API credentials or production issuer/JWKS settings.

The native mobile client is a public client. Register it without a client secret and use Authorization Code + PKCE (S256). Keep client IDs and issuer URLs as public configuration only. Never place client secrets or management API tokens in `EXPO_PUBLIC_*` variables.

### ZITADEL Android test build configuration

The operator's ZITADEL development registration screenshots confirm:
- issuer: `https://field-c8jcrm.eu1.zitadel.cloud`;
- native public client ID: `402932965451043428`;
- registered redirect URI: `agrifield://callback`;
- PKCE enabled, client authentication method `None`, Authorization Code response, Refresh Token enabled, and Development Mode enabled.

The mobile app's configured redirect URI must be an exact match. The checked-in `mobile/.env.example` now uses `agrifield://callback` rather than the old inconsistent `agrifield://auth/callback` example.

**Additional ZITADEL setting required for the current Worker verifier:** in the Native application's **Token Settings**, set **Token Type = JWT** (not the default opaque Bearer token). The existing Worker verifies RS256 JWT signatures from the JWKS endpoint; it cannot validate opaque access tokens. Keep the public native client / PKCE settings unchanged.

The ZITADEL **Agri Field Evaluation** project ID shown in the operator screenshot is `402932719681540708`. The test build requests the reserved audience scope `urn:zitadel:iam:org:project:id:402932719681540708:aud` and the isolated Worker expects that project ID in the access token's `aud` claim. This is the API project audience, not the mobile client ID. If the actual issued access token does not contain this audience, inspect its claims and correct the test configuration; do not disable audience validation.

The PR-scoped `.github/workflows/demo-android-poc.yml` now builds a separate standalone ZITADEL authentication APK with the OIDC values embedded at build time. The issuer, client ID and redirect URI match the screenshots; the API audience and reserved project-audience scope use the Agri Field Evaluation project ID. These values are public native-client configuration, not secrets. No client secret, management credential or user password is bundled.

The isolated staging Worker is deployed at `https://agri-field-app-zitadel-dev.emanuelchat1991.workers.dev` and configured with the ZITADEL JWKS URL (`https://field-c8jcrm.eu1.zitadel.cloud/oauth/v2/keys`), exact issuer and Agri Field Evaluation project audience. Its separate D1 database has the platform migrations applied and a synthetic development organization/project. It still requires an active Agri Field user row keyed by the actual ZITADEL access-token `sub` and an active project membership. Do not point this test build at the production Worker/database. Confirm the token's actual `iss`, `aud`, `sub`, `exp` claims using a redacted/local inspection process; never paste raw tokens into GitHub or chat.

The current staging Worker is ready for authentication testing once the test user's subject is provisioned in staging D1. Until then, the provider may complete login/token exchange but `/api/auth/me` will return `user_not_active`; this is an expected identity-mapping gate, not a reason to weaken JWT validation or bypass server authorization.

Operator setup update (2026-12-06): the operator has created a Logto native application and a ZITADEL native application inside the respective cloud accounts, both labelled Production. The registered callback shown in both consoles is `agrifield://callback`; PKCE/public-client settings are configured and refresh-token rotation/grant is enabled in both consoles. These are production-labelled registrations, not evidence of a production Agri Field cutover. Leave them untouched and do not connect them to the live API. Before running the POC, create separate development-labelled native application registrations (or separate development tenants/instances if available) and use only those public client IDs with a non-production Worker/API and synthetic identities. No client secrets, refresh tokens or management credentials are stored in the repository.

Deployment verification (7 Dec 2026): GitHub Actions run `47877227777` successfully deployed the isolated Worker. Remote D1 inspection confirmed all three migrations are applied and the synthetic organization/project rows exist. The ZITADEL APK job in that run was still building at the time of this update.


### Development test identity provisioned (7 Dec 2026)
The ZITADEL user shown in the operator-provided console screenshot was provisioned only in the isolated `agri-field-zitadel-dev` D1 database:
- ZITADEL subject/user ID: `402796055080480347`
- Agri Field development organization: `zitadel-dev-org`
- Development project: `zitadel-dev-project`
- Agri Field role: `FIELD_AGENT`
- Project membership: `FIELD_AGENT`, `ACTIVE`

The user row and project membership were written and read back successfully. This is a test-only mapping; it does not create or modify a ZITADEL account, grant access to any production organization/project, or change production data. The user's email is used only as a display/contact attribute; identity mapping is keyed by the ZITADEL subject ID.

## 4. Comparable test design

Run the same tests against both providers using separate synthetic identities.

| ID | Test | Required evidence |
|---|---|---|
| AUTH-01 | OIDC discovery | Issuer metadata matches configured issuer; authorization and token endpoints present |
| AUTH-02 | Native PKCE login | Android browser login returns to exact registered deep link; S256 code exchange succeeds |
| AUTH-03 | State and callback validation | Wrong state, wrong redirect, missing code and provider error are rejected |
| AUTH-04 | Cold-start callback | App completes login when Android recreates/starts the app from the redirect |
| AUTH-05 | Token storage | Access/refresh credentials remain in SecureStore, not AsyncStorage or logs |
| AUTH-06 | Refresh lifecycle | Expiry, rotation, reuse, revocation and failed refresh behavior are handled safely |
| AUTH-07 | Backend token validation | Worker accepts only intended signature, issuer, audience, expiry and not-before claims |
| AUTH-08 | JWKS rotation | Unknown `kid` causes safe refresh/retry; invalid signature is rejected |
| AUTH-09 | Tenant mapping | Provider subject maps to an explicitly provisioned Agri Field user; unknown subject is denied |
| AUTH-10 | Project authorization | API returns only server-authorized projects; forged local project IDs are rejected |
| AUTH-11 | Logout/revocation | Local credentials cleared; provider session/revocation behavior documented and tested |
| AUTH-12 | Offline continuation | Previously authorized local workspace behavior is explicit; no new authorization is inferred offline |
| DEMO-01 | Local demo entry | Demo APK shows Explore Demo without OIDC configuration |
| DEMO-02 | Demo isolation | Demo uses only local synthetic scope and cannot read authenticated tenant databases |
| DEMO-03 | Sync prohibition | Demo cannot invoke record sync, evidence upload, marketplace sync or production API writes |
| DEMO-04 | Mode transition | Leaving demo clears demo scope; organization sign-in starts from a clean authenticated scope |
| COST-01 | Cloud cost | Record free-tier quotas, MAU/DAU/token metering, organization/RBAC/MFA/SSO add-ons and overage behavior |

## 5. Logto-specific evaluation

- Use the official React Native/Expo integration guide as the SDK candidate.
- Compare its native browser/redirect and SecureStore behavior with the current hand-written OIDC client.
- Record which required capabilities are available in the selected cloud plan versus paid add-ons.
- Test organization membership/roles, but keep project authorization in Agri Field.
- Do not add the Logto SDK to the production dependency graph during this evaluation. If needed, use an isolated POC app/package or a temporary branch.

Official references:
- https://logto.io/
- https://docs.logto.io/quick-starts/expo
- https://logto.io/pricing/

## 6. ZITADEL-specific evaluation

- Use the native OIDC Authorization Code + PKCE flow with a public client.
- Verify access-token signing algorithm, issuer, audience, JWKS URL and key rotation against the existing Worker verifier.
- Evaluate organization/project model and role features without moving Agri Field project authorization into ZITADEL.
- Record free-tier DAU limits and any paid-tier requirements.
- Do not modify production Worker variables or secrets.

Official references:
- https://zitadel.com/
- https://zitadel.com/docs
- https://zitadel.com/pricing

## 7. Demo mode requirements

Demo mode is a product demonstration path, not a weaker authentication path.

- Local demo data is synthetic and device-local.
- Demo database scope is distinct from every authenticated user/project scope.
- Demo session must keep background sync stopped.
- The shared mobile API-origin boundary rejects all Worker API access when `EXPO_PUBLIC_DEMO_MODE=true`, providing a guard beneath UI/background/manual/retry paths.
- Record sync and evidence upload must be impossible from demo mode, including manual/retry paths.
- Demo must not call production API write endpoints.
- Demo data must never be merged automatically into a real organization workspace.
- The demo build is explicitly enabled with `EXPO_PUBLIC_DEMO_MODE=true`; regular preview/production builds must not expose demo mode accidentally.
- Hosted demo, if later added, must use a separate staging backend and synthetic tenant, not production.

## 8. Architecture decision criteria

Score both providers using evidence, not feature-list claims:
1. Android login and callback reliability.
2. Secure token lifecycle and refresh behavior.
3. Compatibility with Worker RS256/JWKS verification.
4. Explicit Agri Field user/organization mapping.
5. Ease of preserving the current provider-neutral boundary.
6. Organization management capability and total cloud cost.
7. Cloud residency, support and operational controls.
8. Exit/migration effort and portability of user subject identifiers.

A provider cannot pass if it requires weakening backend authorization, sharing production secrets, exposing a client secret in the app, or migrating existing accounts as a prerequisite to evaluation.

## 9. Deliverables and decision gate

Deliver:
- separate Logto and ZITADEL development-tenant configuration records (no secrets committed);
- reproducible Android test build configuration isolated from production;
- AUTH/DEMO test results and logs with tokens/PII redacted;
- cloud pricing worksheet for realistic pilot usage;
- recommendation with evidence, known gaps and migration/exit cost.

Decision gate:
- Do not select a winner until both candidates have run through the same acceptance matrix.
- Do not migrate users or change production authentication as part of this POC.
- Any later production cutover requires a separate explicit approval, account-linking strategy, rollback plan and security review.
