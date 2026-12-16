# Agri Field Mobile — Product Specification and Implementation Roadmap

**Status:** Product direction agreed; implementation roadmap  
**Primary client:** Expo / React Native Android, retaining iOS compatibility  
**Primary users:** Field agents first; supervisors second; farmer-facing accounts optional and later-stage.

> **Roadmap authority:** The consolidated product, capability and repository execution roadmap is [MASTER_PRODUCT_CAPABILITY_REPOSITORY_IMPLEMENTATION_PLAN.md](./MASTER_PRODUCT_CAPABILITY_REPOSITORY_IMPLEMENTATION_PLAN.md). This file remains the detailed mobile specification and mobile delivery plan; its mobile requirements must stay aligned with the master plan. Architecture decisions remain governed by [ARCHITECTURE_DECISION_AND_VALIDATION_REGISTER.md](./ARCHITECTURE_DECISION_AND_VALIDATION_REGISTER.md).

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
| Farm Passport / Buyer Intelligence | Capture source facts/evidence in field context; no buyer portal in agent app | Supplier disclosure console, buyer portfolio, authorized Farm Passport, evidence review and controlled reports |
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


## 15. Mapping architecture decision — field-first and offline-capable

This section adopts the relevant parts of the supplied mapping reference while preserving the existing Agri Field architecture. It is an architecture direction and validation plan, not a claim that the native map or offline downloads are already implemented.

### 15.1 Mobile map renderer

- Evaluate **MapLibre React Native** as the preferred mobile map renderer, replacing the current Google Maps-specific implementation if the compatibility spike passes.
- The current app baseline is Expo SDK 57 / React Native 0.86. Current MapLibre React Native documentation specifies React Native 0.80+ and New Architecture support, so the version family appears compatible. Pin and test an exact package version; verify Expo config-plugin prebuild, Android release build, iOS implications and runtime behavior before merging.
- MapLibre is a rendering engine, not a free map-data or tile-hosting service. Production styles, vector tiles, glyphs, sprites and offline distribution require an identified source with appropriate usage and redistribution rights.
- Do not depend on MapLibre demo tiles or an unverified public tile endpoint in production.
- The map screen must have independent states for renderer initialization, style/tile loading, location permission, GPS fix and geometry editing. A failure in one must not crash or silently exit the others.
- Keep map attribution visible and accessible.

### 15.2 Offline basemaps and regional downloads

- Offline map regions are a product requirement, but ship them in stages: first prove online rendering and geometry workflows; then add managed offline regional packs.
- Prefer compact vector map packages for roads, settlements, waterways and labels. PMTiles/MBTiles are candidate distribution formats, not a decision to adopt a specific provider or format before native compatibility and licensing are tested.
- A regional pack must include or resolve all required style resources, vector sources, glyphs and sprites; downloading only vector tile data is insufficient for a complete offline style.
- Provide a Region Manager showing region name/boundary, pack version, source, size estimate, download progress, last update, integrity/completeness and delete/update actions. Allow Wi-Fi-only downloads and explicit user confirmation for large downloads.
- Keep map-pack storage separate from the SQLite business-data database and evidence queue. Enforce storage quotas and safe cleanup; never delete unsynced field records or evidence as a side effect of map-cache cleanup.
- Public OpenStreetMap standard raster and vector tile servers must not be used for bulk prefetching or offline-region downloads. Use self-hosted tiles or a provider whose terms explicitly permit offline downloads and redistribution. Display required attribution and retain source/license metadata for every pack.
- Design a source adapter so tile hosting can change without changing plot records or business logic. Do not make a commercial provider or paid subscription a prerequisite until costs and regional coverage are evaluated.

### 15.3 Boundary capture modes

Support two complementary workflows:

1. **Walk the perimeter:** record GPS vertices while an agent walks the boundary. Show recording state, elapsed time, point count, current accuracy, distance and a clear pause/resume/finish control. Filter obviously poor or duplicate points conservatively; retain capture metadata and never silently claim survey-grade accuracy.
2. **Tap on map:** add, move and remove vertices manually. This must work when GPS is denied/unavailable and when the map is available offline. Provide undo/redo, close polygon, vertex count and clear save/cancel actions.

Both modes must support reviewing and editing a saved boundary. A plot can have a draft geometry before it is accepted as a verified boundary.

### 15.4 GPS quality and provenance

- Store per-fix latitude, longitude, horizontal accuracy in metres, timestamp and available provider metadata; record device/app capture context where appropriate.
- Use configurable quality bands rather than a universal hard-coded 5 m or 10 m block. Show a warning when accuracy is worse than the project threshold, let the agent wait for a better fix, and allow a reasoned override where policy permits.
- Do not fabricate precision, interpolate missing GPS points as measured facts, or silently discard the original capture trace.
- Distinguish GPS-derived vertices from manually placed vertices in the capture metadata.
- A map's approximate fallback camera center is only a viewing aid and must never be saved as a measured farm coordinate.

### 15.5 Geometry calculations and validation

- Use a tested GeoJSON geometry library suitable for React Native (Turf modules are candidates) for immediate client-side preview of area and perimeter. Validate package size, runtime performance and supported geometry types before adoption.
- Display area in hectares and optionally acres, with an explicit approximate/preview label until server validation. Keep canonical geometry in WGS84 longitude/latitude GeoJSON.
- Validate coordinate ranges, ring closure, minimum distinct vertices, polygon/multipolygon structure, self-intersections and complexity limits. Test antimeridian and unusually large geometry cases where relevant.
- A local overlap check may warn about possible duplicates or intersections with already-downloaded plots. It must not make a final cross-agent or project-wide decision because the device may have stale or incomplete data.
- Treat containment, partial intersection, shared edges/touching and duplicate geometries as separate outcomes. A single boolean-overlap predicate is not sufficient for all these cases.
- The Worker API must repeat authoritative validation, enforce project scope and version preconditions, and record audit evidence before accepting shared geometry.
- The current backend is Cloudflare Worker + D1, not PostgreSQL/PostGIS. Do not introduce PostgreSQL or a second backend solely to follow the reference. Implement the first authoritative geometry checks within the existing Worker architecture using tested geospatial code and bounded queries. Re-evaluate a spatial database only when scale/query requirements justify a deliberate backend architecture change.

### 15.6 Plot and evidence persistence

- Save geometry drafts and GPS capture traces transactionally in local SQLite, linked to stable farmer and plot IDs and the current organization/project scope.
- Persist edits and outbox events atomically so app termination cannot leave a plot changed without a corresponding sync event.
- Keep geometry version, local edit status, source mode, capture timestamps, GPS quality summary and validation state.
- Photos should retain original evidence where required; create a compressed upload derivative rather than destructively replacing the original. Store capture metadata separately from rendered overlays.
- Any visible photo watermark must be an optional derivative and must not replace original evidence or alter its hash. Do not expose agent identity or sensitive coordinates in a shared image unless the project's policy authorizes it.
- Upload evidence through the existing Worker/R2 flow with resumable/retry-safe behavior. Do not add a separate media backend.

### 15.7 Navigation to field sites

- First release: offer safe coordinate deep links to installed Organic Maps or OsmAnd where supported, with a clear fallback to the device's available map application.
- Do not claim turn-by-turn routing is embedded in Agri Field. The external navigation app owns route guidance.
- Embedded offline routing with GraphHopper or Valhalla is a later evaluation only if user research shows external navigation is insufficient and the operational cost of distributing/running routing data is justified.

### 15.8 Web mapping boundary

- Keep the web map independent of the native mobile renderer. Leaflet is a reasonable lightweight candidate for basic web viewing and editing; OpenLayers can be evaluated if advanced GIS formats/projections become real requirements.
- Reuse the same GeoJSON contract, plot IDs, validation rules and Worker authorization boundary across mobile and web.
- Satellite imagery (including Esri or other sources) is an optional online layer subject to provider terms, attribution, coverage, caching and offline rights. Do not assume it is free to redistribute or download offline.
- Sentinel-2/NDVI, deforestation and crop-health layers belong to a later remote-sensing capability, not the initial boundary-capture release. Any derived result must include source, acquisition date, resolution, processing method and uncertainty.

### 15.9 Mapping delivery gates

**Gate M0 — Renderer and screen reliability**
- Map screen opens on the supported Android demo APK without crash.
- Basemap loads online with attribution.
- Renderer failure, missing style, denied permission and GPS-off states are recoverable and independently explained.
- Manual map interactions do not require a GPS fix.

**Gate M1 — Plot capture**
- Tap-to-map and walk-the-perimeter capture both create valid draft GeoJSON.
- Accuracy and source metadata are retained.
- Undo, edit, close, save, reopen and app-restart persistence work.
- Area/perimeter preview is clearly approximate and test fixtures verify calculations.

**Gate M2 — Offline field map**
- A licensed regional pack can be downloaded, resumed, verified, updated and deleted.
- The same region renders after force-close/restart with all network access disabled.
- Plot capture and SQLite persistence continue offline.
- Storage cleanup cannot remove unsynced records or evidence.

**Gate M3 — Shared spatial integrity**
- Worker validates geometry and project scope.
- Server detects duplicate/overlap/containment/touching cases according to documented policy.
- Concurrent edits and stale versions return explicit conflict states.
- Sync retry is idempotent and no false synchronized state is shown.

**Gate M4 — Navigation and advanced layers**
- External offline navigation links are tested on supported installed apps.
- Satellite/remote-sensing layers are separately licensed and validated before release.


### 15.10 Mobile renderer decision — MapLibre primary, Google optional

**Decision (2026-12-04):** MapLibre React Native is the primary native mobile map renderer for Agri Field. Google Maps may be supported later as an optional, separately configured provider; it is not the default renderer and is not a prerequisite for field capture.

- Keep the application mapping contract renderer-neutral: WGS84 GeoJSON, stable plot IDs, capture provenance, GPS accuracy/timestamps, geometry validation and Worker authorization must not depend on MapLibre or Google-specific objects.
- Implement MapLibre behind a small native-map adapter. Keep map camera, rendered geometry, user-location display and map readiness separate from GPS acquisition, local SQLite reads, geometry editing and sync.
- Pin and validate the exact `@maplibre/maplibre-react-native` release with the repository's Expo SDK 57 / React Native 0.86.3 / New Architecture combination before adopting it. Current upstream setup documentation states React Native >=0.80 and requires the New Architecture; Expo requires the config plugin and a native rebuild. Expo Go is not a valid runtime for this native module.
- Do not treat MapLibre as a map-data provider. The initial development style is a smoke-test resource only. Before release, select a provider/style with documented coverage, attribution, terms, reliability, regional performance, costs and explicit offline-download/redistribution rights.
- Never bulk-download the public OpenStreetMap standard tile service. Offline regional packs must use a self-hosted or explicitly licensed provider and be validated for complete style dependencies (tiles, glyphs, sprites and referenced sources).
- Keep Google Maps out of the default mobile dependency/configuration while MapLibre is primary. If Google support is later justified, add it as a separate native adapter/build configuration and use a Google Cloud key restricted to the Android package name, signing certificate and required Maps SDK APIs. A client-side Maps SDK key is embedded in the native app by design; it is not a server secret. The supplied demo key must not be treated as a production credential or committed to source control.
- Do not implement a runtime provider switch until both native providers are included, tested and supported by an explicit product/configuration policy. A build-time provider selection is safer for the first optional Google implementation.
- Preserve graceful manual-map operation when GPS is denied/unavailable. A map style/network failure must be visible and recoverable, and must not crash the field-capture screen or discard the local geometry workflow.

**Migration gates before replacing the current renderer:**
1. Confirm package peer requirements, New Architecture, Expo config plugin resolution and clean Android prebuild.
2. Render a licensed online style on a supported Android build; verify attribution and failure states.
3. Render saved Polygon geometry and markers; verify tap-to-add, undo, camera fit and map readiness.
4. Verify GPS permission denial, GPS unavailable, GPS retry and map use without GPS.
5. Verify local SQLite save/reopen/edit and restart persistence; verify no renderer-specific data enters GeoJSON or the sync payload.
6. Only after the above, add offline-pack support and validate a complete licensed regional pack with network disabled.
7. Remove `react-native-maps` and `react-native-maps-directions` only after a repository-wide import/reference scan proves no other mobile feature depends on them.

**Status:** Direction accepted; migration not yet implemented or runtime-validated. The current `MapView.js` still imports `react-native-maps` and forces `PROVIDER_GOOGLE`. The previous Google provider configuration gap therefore remains until the MapLibre implementation replaces that path. This decision does not prove the earlier Android force-close root cause.

## 16. Reusable Field Platform boundary and mobile scope

The mobile application is the field-execution client for Agri Field's first commercial specialization: agriculture. Its implementation should preserve a reusable field-execution foundation, but it must not become a generic all-industry application in the first agricultural release.

### 16.1 Shared mobile capabilities

The following capabilities are candidates for reuse across agricultural commodities and future field-intensive domains:
- Secure human sign-in and locally available authorized work context.
- Assigned task and activity execution, with explicit lifecycle states.
- Location capture and geospatial observations with source/accuracy metadata.
- Versioned forms/templates and structured observations.
- Evidence capture, local metadata, upload lifecycle and review references.
- Offline persistence, durable synchronization queue, retry and conflict handling.
- Clear local, submitted, server-acknowledged and reviewed states.
- Accessible field UX, localization, low-bandwidth operation and recoverable errors.

These capabilities should be factored into shared modules only where actual implementation and repeated requirements justify it. Do not create a speculative mobile SDK or generalized plugin framework before a second validated use case exists.

### 16.2 Agriculture remains the first mobile domain

The current mobile release continues to prioritize farmer, farm, plot, crop/production and agricultural field-activity workflows. Agricultural domain validation, terminology, evidence and permissions remain owned by the agriculture specialization.

Future inspection or monitoring clients may reuse task execution, forms, location, evidence, offline storage and synchronization, but must supply their own domain models, templates, validation, safety requirements and regulatory controls. A generic task or location must not replace a farmer, plot, crop cycle, asset, facility or regulated inspection record.

### 16.3 External platform requests are a future boundary

The mobile application must not directly trust arbitrary partner-provided work or expose local databases to external platforms. Future external requests must enter through the governed backend API, be authenticated and authorized, validated against an allowed activity/template and organization scope, then accepted or rejected before becoming assignable work.

Once an authorized task is assigned and made available to an agent, offline execution must not depend on the partner platform remaining online. Completion, synchronization, supervisor review and partner result acknowledgement remain distinct states. Evidence is delivered only through separately authorized references.

### 16.4 Scope and acceptance guardrail

No cross-sector mobile product, partner request API, white-label mode or generic workflow designer is required for the current agricultural release. The current P0/P1 acceptance gates remain controlling: map and GPS reliability, durable offline capture, restart recovery, safe synchronization, evidence recovery, assignment/review workflow and physical Android validation.

**Authority:** The master product/capability implementation plan defines the platform reuse sequence; the architecture decision register defines domain, partner and security boundaries. This mobile specification defines the field-client behavior within those boundaries.


## 17. Future Buyer Intelligence boundary

Buyer Intelligence and Origin Evidence is proposed and deferred. It does not add a Release 1 mobile dependency or change the field-agent information architecture.

- Mobile remains the field execution and evidence-capture tool. Agents create source records in farmer/farm/plot/task context and see accurate local, sync and review states.
- Supplier portfolio management, disclosure selection/approval and buyer access are primarily web workflows.
- Buyers are not field agents by default and do not inherit project membership or access to the agent app.
- Mobile must not create a second Farm Passport data store. Buyer views compose authorized records from canonical backend domains.
- External buyer disclosure must not be exposed from a mobile cache unless a valid scoped authorization and explicit offline policy permit it.
- This capability must not delay current P0/P1 mobile reliability or weaken offline persistence, evidence integrity, synchronization or server authority.
- See the [Buyer Intelligence and Origin Evidence specification](./BUYER_INTELLIGENCE_AND_ORIGIN_EVIDENCE_SPECIFICATION.md).
