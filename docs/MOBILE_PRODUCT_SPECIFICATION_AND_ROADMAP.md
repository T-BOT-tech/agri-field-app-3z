# Agri Field Mobile — Product Specification and Implementation Roadmap

**Status:** Product direction agreed; implementation roadmap  
**Primary client:** Expo / React Native Android, retaining iOS compatibility  
**Primary users:** Field agents first; supervisors second; farmer-facing accounts optional and later-stage.

## 1. Product promise

Agri Field Mobile helps agricultural field teams plan and complete fieldwork, collect trustworthy farm data, document observations and evidence, and continue working when connectivity is unavailable.

The mobile app is the field execution tool, not a small copy of the web application. The web application is the primary environment for configuration, administration, complex review and advanced analytics.

## 2. Agreed product principles

1. **Field agents first.** Optimize for outdoor work on low-to-mid-range Android phones.
2. **Offline is essential.** Core fieldwork must remain usable without a network.
3. **Server remains authoritative.** Local SQLite is a device working store and durable outbox, not the authority for shared identity, permissions, organization/project membership or shared records.
4. **Explicit synchronization.** Distinguish queued, uploading, received, applied, conflict, rejected and failed states. Never label an item synchronized until the server confirms application.
5. **Evidence integrity.** Link evidence to its farmer, plot, survey or task, with stable identifiers, content hashes and upload/review lifecycle.
6. **Farmer accounts are optional.** Agents can register and serve farmers who do not have accounts, smartphones or connectivity.
7. **Progressive intelligence.** AI assists field staff; it does not silently make authoritative decisions or replace professional review.
8. **Accessible field UX.** Large touch targets, clear language, low-bandwidth behavior, localization, safe-area handling and recoverable errors are baseline requirements.

## 3. Users and permissions

### Field agent — primary
- Access assigned organization/project work.
- Register and update permitted farmer and farm records.
- Map plots, complete assigned surveys, record observations and capture evidence.
- Work offline and synchronize when connected.
- See own queue state and actionable validation errors.
- Cannot administer organization membership, publish schemas, review restricted evidence, read audit logs or resolve privileged conflicts unless separately granted an appropriate role.

### Supervisor / project manager — secondary
- Configure and assign field activities through authorized surfaces.
- Review submissions and evidence where permitted.
- Monitor coverage, completion, quality and synchronization exceptions.
- Resolve conflicts only through explicit, version-checked backend operations.
- Review audit evidence according to project role.

### Farmer — optional future participant
- No account is required for an agent to register a farmer.
- A farmer portal/account may later expose only explicitly consented, farmer-appropriate information and services.
- Farmer-facing identity and profiles must not be conflated with agent-created field records.

## 4. Mobile information architecture

Use five primary navigation destinations:

1. **Home** — assigned work, progress, alerts, sync health and quick actions.
2. **Farmers** — farmer search, registration, profiles, household/group links and visit history.
3. **Map** — plot discovery, GPS capture, manual boundary drawing, geometry review and plot details.
4. **Work** — assignments, visits, surveys, observations and follow-ups.
5. **Profile** — current account, organization/project context, language, device/offline status, settings and support.

Contextual actions should be available from the relevant record rather than creating a separate top-level destination for every feature. Evidence capture should be launched from a farmer, plot, survey or task context, with a general capture shortcut creating a draft that requires later attachment.

## 5. Capability scope

### Pillar A — Collect and document (first delivery priority)
- Farmer registration, profile, search and duplicate detection.
- Farmer groups/cooperatives and household relationships where supported by the data model.
- Multiple plots per farmer.
- GPS-assisted point and polygon capture, manual polygon drawing, boundary editing and review.
- Geometry validation, GPS accuracy display, coordinate metadata and server-authoritative area calculation.
- Dynamic, versioned survey forms with required/conditional fields, drafts and validation.
- Crop, production, soil, irrigation, pest and disease observations through configurable forms.
- Photo/document evidence capture, metadata, hashes, local persistence and resumable upload.
- Record history and clear attribution.

### Pillar B — Operate and manage (second delivery priority)
- Assigned tasks and field visits.
- Visit outcomes, follow-up tasks and checklists.
- Team activity and supervisor review.
- Submission quality checks and exception handling.
- Coverage and completion summaries.
- Offline assignment snapshots with explicit expiry/refresh behavior.

### Pillar C — Understand and improve (progressive delivery)
- Crop and farm monitoring over time.
- Field observations and seasonal activity timelines.
- Data-quality and anomaly indicators.
- Contextual agricultural guidance and recommendations.
- Assisted crop/pest/disease identification when validated datasets and appropriate safeguards exist.
- AI suggestions must be reviewable, attributable and distinguishable from verified observations.

## 6. Offline and synchronization contract

### Local behavior
- Farmer, plot, survey and draft evidence workflows must work offline after required project data and form schemas have been downloaded.
- Persist drafts and queued mutations transactionally.
- Keep stable entity IDs, event IDs and idempotency keys across retries.
- Store explicit local state and retry metadata.
- Protect local data with device-appropriate storage controls; never place secrets or long-lived credentials in ordinary application data tables.
- Clearly distinguish device-local demo/sample data from authenticated project data.

### Sync behavior
- The Worker API remains authoritative for authentication, authorization, validation, tenant/project boundaries, version checks, audit records and shared state.
- Retry safely with bounded backoff and stable idempotency.
- Treat server RECEIVED as accepted for processing, not applied/synchronized.
- Mark local records synchronized only after explicit APPLIED/success confirmation.
- Preserve and expose CONFLICT, REJECTED and FAILED distinctly.
- Never silently overwrite server state or apply incoming conflict snapshots without entity-specific server validation and version preconditions.
- Evidence binaries and metadata must reconcile safely after interrupted uploads; do not report evidence uploaded until the server confirms the committed object.
- Provide a user-readable queue with retry, details and supported conflict actions.

### Offline authorization
- Cache only the minimum authorization context needed for a defined offline period.
- Expire offline authorization predictably; explain when re-authentication or reconnection is required.
- Revocation and role changes take effect at the next successful server contact; high-risk actions must not rely solely on stale local state.

## 7. GPS mapping product requirements

Mapping is a core field workflow and must not depend on GPS being available merely to open the screen.

- Open the mapping workspace even when location permission is denied or GPS is unavailable.
- Explain location permission purpose and provide a retry path.
- Allow manual boundary drawing when GPS is unavailable.
- Show location accuracy and capture metadata; do not imply precision the device cannot provide.
- Validate GeoJSON geometry, coordinate ranges, closed rings, self-intersections and supported complexity before submission; repeat authoritative validation on the server.
- Calculate area from geometry on the server. Client area is a preview only.
- Clearly label approximate location/fallback map center.
- Support save, reopen, review and edit of existing plot boundaries.
- Keep map rendering provider configuration separate from GPS permission and location acquisition. A missing map-provider API key must produce a clear fallback/error state, not crash the app.
- Never infer an EUDR/deforestation compliance result from geometry alone. Use UNKNOWN until a separately validated assessment exists.

## 8. Navigation, accessibility and localization

- Design for common Android screen sizes and system safe areas, including gesture and three-button navigation.
- Ensure bottom actions and navigation are never obscured by system bars or keyboard.
- Use large, high-contrast touch targets and readable typography outdoors.
- Support localization architecture from the beginning; prioritize languages selected by deployment and user validation.
- Use local date, number, area and measurement formatting without changing canonical stored values.
- Provide clear loading, empty, permission-denied, offline, retryable-error and permanent-error states.
- Avoid destructive actions without confirmation and clear dependency explanations.

## 9. Mobile versus web boundary

| Capability | Mobile emphasis | Web emphasis |
|---|---|---|
| Farmer and plot records | Capture, lookup, field updates | Bulk management and review |
| Mapping | GPS capture and practical boundary edits | Detailed GIS review and analysis |
| Surveys | Complete and save forms | Design, publish and version forms |
| Evidence | Capture and upload | Review, verify and manage |
| Field operations | Assigned work and visit execution | Planning, assignment and supervision |
| Analytics | Personal/team field summaries | Advanced reporting and cross-project analysis |
| Administration | Account and device settings | Organization, project and policy administration |
| Marketplace | Discover/use relevant resources | Catalog and provider administration |

## 10. Delivery roadmap and gates

### Phase 0 — Stabilize the Android field app
- App launches reliably on supported Android devices.
- Demo mode is visibly and technically isolated from authenticated sessions and server sync.
- Navigation, safe areas, permissions and error handling are robust.
- Mapping opens without crashing; native map rendering and GPS acquisition are tested independently.
- No accidental production API or data access from demo mode.

**Exit gate:** Repeatable Android launch and navigation test; no startup crash; demo isolation verified.

### Phase 1 — Complete the field data loop
- Farmer create/read/update and profile navigation.
- Plot capture, save, reopen and edit.
- Survey create, validate, save, list and reopen.
- Evidence capture, local persistence and upload lifecycle.
- Queue inspection, retry and supported conflict handling.
- End-to-end offline → reconnect → server-confirmed application.

**Exit gate:** An agent can complete a realistic farmer visit offline and later synchronize it without data loss, duplicate writes or false success indicators.

### Phase 2 — Field operations and supervision
- Assignments, visit scheduling/recording and follow-ups.
- Supervisor review and data-quality exceptions.
- Team progress and coverage reporting.
- Offline assignment refresh/expiry.

**Exit gate:** A supervisor can assign and review work while agents complete it with auditable outcomes.

### Phase 3 — Monitoring and intelligence
- Crop/season timelines and monitoring observations.
- Validated rules and data-quality indicators.
- Contextual advisory content.
- Optional AI assistance with human review and provenance.

**Exit gate:** Recommendations are traceable to data, rules or models and are never presented as verified facts without validation.

### Phase 4 — Farmer participation and ecosystem
- Optional farmer accounts and consent-based access.
- Farmer-facing records, notifications and services.
- Cooperative and service-provider workflows.
- Marketplace discovery and transactions only when separately scoped.

**Exit gate:** Farmer access is consented, least-privilege and isolated from agent and organization administration.

### Phase 5 — Regional scale
- Country/language/measurement packs.
- Regional deployment and data-residency controls.
- Operational observability, support tooling and disaster recovery.
- Large organization/team performance and integration APIs.

**Exit gate:** Legal, security, operational and regional readiness independently reviewed before production expansion.

## 11. Non-goals for the first mobile release

- Full marketplace administration or a general commerce app.
- Full accounting/ERP functionality.
- A universal workflow engine.
- Autonomous AI decisions about farmer eligibility, compliance or agronomic treatment.
- Desktop-grade GIS editing.
- Organization-wide administration on a field agent's phone.
- Features that require continuous internet for ordinary field capture.

## 12. Quality and release gates

Every release candidate must separately report:

1. **Static/repository:** lint, typecheck, dependency and configuration checks.
2. **Automated tests:** mobile unit/integration tests, Worker authorization/sync tests, web checks where affected.
3. **Native build:** Android build and Expo Doctor for the exact commit.
4. **Device verification:** install, launch, navigation, permissions, offline workflows, GPS/map behavior, camera/evidence, background/foreground recovery and low-connectivity behavior on a real Android device.
5. **Backend integration:** authenticated project scoping, sync idempotency, conflict paths, evidence upload and audit behavior against non-production test environments.
6. **Security/privacy:** local data protection, authorization expiry, consent, data minimization and no secrets in client bundles.
7. **Release provenance:** exact source commit, build profile, artifact identifier and test evidence.

A successful APK build is not proof of runtime correctness. A passing unit suite is not proof of real-device GPS, camera or offline behavior.

## 13. Current baseline and immediate focus

The current mobile project has a foundation for farmer records, local SQLite persistence, survey capture, evidence capture, a local queue, synchronization and a demo experience. Recent work also introduced plot workspace and boundary editing paths.

The immediate focus is not to add more product areas. It is to verify and complete the existing end-to-end field workflows, especially:
1. Android startup and safe-area stability.
2. Map screen launch, native map rendering, GPS permission/retry, polygon drawing and plot persistence.
3. Farmer profile → survey creation → survey list refresh and persistence.
4. Evidence capture → local queue → committed upload reconciliation.
5. Offline queue state correctness and conflict review.
6. Demo-data isolation from real accounts and server sync.

Do not treat a screen that opens as a completed workflow. Each flow must be tested through persistence, navigation away/back, app restart, offline operation and (where applicable) server-confirmed synchronization.

## 14. Product success measures

- Percentage of assigned visits completed.
- Farmer/plot records successfully captured per field day.
- Percentage of plots with valid geometry and recorded accuracy metadata.
- Survey completion and validation rates.
- Evidence upload success and recovery rate.
- Offline work retained without loss after restart.
- Sync delay and unresolved conflict rate.
- Duplicate farmer/entity rate.
- Field-agent task completion time and usability feedback.
- Data-quality correction rate after supervisor review.

Collect these measures with privacy-aware, purpose-limited telemetry and avoid exposing farmer personal data unnecessarily.
