# Agri Field — Architecture Decision & Validation Register

**Status:** Working decision register  
**Last reviewed:** 2026-12-04  
**Applies to:** Mobile, Worker API, web client, data platform, identity, mapping and future marketplace.

> This register distinguishes a documented direction from a technically validated implementation and from production approval. A passing unit suite or successful APK build alone does not establish field reliability, legal compliance or commercial demand.
>
> **Roadmap relationship:** [MASTER_PRODUCT_CAPABILITY_REPOSITORY_IMPLEMENTATION_PLAN.md](./MASTER_PRODUCT_CAPABILITY_REPOSITORY_IMPLEMENTATION_PLAN.md) is the consolidated product/capability/repository execution roadmap. This register remains the authority for architecture decisions, alternatives, validation evidence and decision status; it does not duplicate the delivery roadmap.

## 1. Decision principles

1. Field outcomes before feature count. Complete core workflows before adding screens.
2. Offline is a core operating condition, not an optional enhancement.
3. The server is authoritative for shared state; device SQLite is a local working store.
4. Agri Field owns organization, project, role and marketplace authorization; identity vendors authenticate people.
5. Preserve evidence, provenance, validation state and audit history.
6. Prefer reversible decisions, stable contracts and export paths.
7. Privacy and jurisdiction are architecture inputs, including logs, backups, evidence, analytics, support access, keys and subprocessors.
8. Build advanced AI, remote sensing and marketplace capabilities only against demonstrated demand.
9. Never conflate local save, queued, received, applied, rejected and conflict states.
10. Repository, preview and production operations are separate authorization and validation boundaries.

## 2. Status vocabulary

| Status | Meaning |
|---|---|
| Direction adopted | Agreed direction; implementation may be incomplete. |
| POC required | Candidate is plausible but needs a focused proof. |
| Validated for current scope | Evidence exists for the stated scope, not blanket production approval. |
| Conditional | Keep only while stated constraints and review gates are satisfied. |
| Deferred | Preserve a seam or contract; do not implement yet. |
| Rejected | Do not pursue unless material new evidence changes the decision. |

Confidence: **High** = strong rationale and adequate evidence for current scope; **Medium** = sound rationale but important tests remain; **Low** = assumption/candidate not demonstrated.

## 3. Decision register

### AF-001 — Product identity and initial customer
- **Decision:** Agri Field is an offline-first agricultural field data collection, operations and intelligence platform. Field agents are initial users; supervisors are secondary users. Organizations/programs are potential economic buyers, not yet commercially proven.
- **Why / how:** Solve reliable, attributable field information first: farmer, plot, survey, observation, evidence, assignment, review and reporting. Farmers recorded by agents do not need accounts by default.
- **Alternatives:** General farmer social app; broad marketplace; generic business suite; analytics-only product.
- **Opportunity:** Reusable trusted field-data foundation for cooperatives, NGOs, exporters, processors, research institutions, lenders, insurers and public programs.
- **Risks:** Buyer and willingness-to-pay assumptions remain unproven.
- **Status / confidence:** Direction adopted / Medium.
- **Validation:** Observe field visits; interview agents, supervisors and budget owners; measure completion time, correction rate, duplicates, evidence completeness and willingness to pay.
- **Revisit when:** Pilot evidence identifies a different primary workflow or buyer.
- **Accountable:** Product lead and pilot partners.

### AF-002 — Three progressive product pillars
- **Decision:** (1) Collect and document, (2) Operate and manage, (3) Understand and improve.
- **Why / how:** Collection creates the evidence base; operations makes it repeatable and accountable; intelligence uses validated data. First complete farmer → plot → survey/observation → evidence → local queue → sync → supervisor review.
- **Alternatives:** Launch all pillars together; lead with AI or marketplace.
- **Opportunity:** Reuse entities, provenance and permissions for monitoring, traceability and analytics.
- **Risks:** Collection must itself solve a paid problem; avoid postponing useful operations features unnecessarily.
- **Status / confidence:** Direction adopted / High.
- **Validation:** Collection completeness/quality; assignment completion and review turnaround; recommendation accuracy, uncertainty and usefulness.
- **Revisit when:** User evidence requires an operations capability earlier in the sequence.
- **Accountable:** Product and capability owners.

### AF-003 — Mobile field execution; web administration
- **Decision:** Mobile is the field execution tool; web is for configuration, administration, complex review and advanced analytics.
- **Why / how:** Focused field workflows on mobile; denser administrative workflows on web. Share API contracts and authorization, not necessarily UI or map renderer.
- **Alternatives:** Identical interface everywhere; web-only PWA.
- **Opportunity:** Role-appropriate UX and independent client evolution over one backend.
- **Risks:** Capability parity drift.
- **Status / confidence:** Direction adopted / High.
- **Validation:** Observe agent tasks on target Android devices and supervisor desktop workflows; test shared permission boundaries.
- **Revisit when:** Field users repeatedly require admin tasks on mobile or supervisors need offline workflows.
- **Accountable:** Product and UX.

### AF-004 — Expo / React Native
- **Decision:** Continue Expo and React Native.
- **Why / how:** One mobile codebase with native capabilities; pin compatible dependencies, use custom native builds where required, and test exact release commits.
- **Alternatives:** Native Android-only; Flutter; PWA-only.
- **Opportunity:** Faster cross-platform delivery and common mobile release pipeline.
- **Risks:** Native package compatibility, build reproducibility and device-specific behavior.
- **Status / confidence:** Direction adopted / Medium.
- **Validation:** Frozen install, dependency matrix, Expo Doctor, Android preview build and real-device critical workflows. Do not claim iOS readiness without iOS validation.
- **Revisit when:** Repeated native compatibility/performance failures cannot be resolved economically.
- **Accountable:** Mobile engineering.

### AF-005 — Offline persistence and synchronization
- **Decision:** SQLite is the mobile working store with durable outbox; server is authoritative.
- **Why / how:** Connectivity loss, app termination and delayed uploads are normal. Persist entity mutation and outbox atomically; use stable IDs, version preconditions, idempotent retries and explicit conflict resolution. Distinguish draft, queued, received, applied, conflict and rejected.
- **Alternatives:** Online-only forms; device as shared authority; universal last-write-wins.
- **Opportunity:** Reliable fieldwork in low-connectivity environments.
- **Risks:** Device loss, sensitive local data, stale authorization, storage exhaustion and concurrent edits.
- **Status / confidence:** Direction adopted / Medium.
- **Validation:** Airplane mode, kill/restart during writes, low storage, expired credentials, repeated sync, interrupted uploads, two-device edits, conflict recovery, device-loss/logout/retention tests.
- **Revisit when:** Data loss, corruption or unacceptable conflict rates occur.
- **Accountable:** Mobile/backend engineering and security.

### AF-006 — Worker API as business and authorization boundary
- **Decision:** One Cloudflare Worker API serves mobile and web and owns business rules and authorization.
- **Why / how:** Avoid divergent client rules. Verify identity, resolve internal user, authorize organization/project, validate relationships, enforce version/idempotency and audit mutations.
- **Alternatives:** Separate backends; direct client database access; identity-provider roles as business authority.
- **Opportunity:** Common API for web, mobile and approved integrations.
- **Risks:** Route-level authorization gaps, operational complexity and platform limits.
- **Status / confidence:** Direction adopted / Medium.
- **Validation:** Tenant/project negative tests, concurrency, audit consistency, API contracts, restore and operational runbooks.
- **Revisit when:** Measured scale, latency, residency or availability requirements cannot be met.
- **Accountable:** Backend engineering/security.

### AF-007 — D1 structured data; R2 evidence
- **Decision:** Keep D1 for initial structured records and R2 for binary evidence; do not add Postgres/PostGIS solely for anticipated mapping.
- **Why / how:** Fits Worker architecture and separates metadata from binary files. Keep bounded tenant/project queries, indexed relationships, migration/restore procedures and storage-independent geometry contracts.
- **Alternatives:** Postgres/PostGIS now; binaries in D1; database-per-country immediately.
- **Opportunity:** Simple initial operations with a deliberate path to specialized spatial/regional stores.
- **Risks:** D1 limits, query/write behavior, regional availability and residency obligations.
- **Status / confidence:** Conditional / Medium.
- **Validation:** Growth/query benchmarks, evidence volumes, export/restore drills, spatial benchmark, provider region and legal review.
- **Revisit when:** Verified workload or law requires a different database/topology.
- **Accountable:** Platform/backend; legal/privacy.

### AF-008 — Provider-independent identity; Agri Field-owned authorization
- **Decision:** Internal Agri Field user ID; external identities mapped by exact `(issuer, subject)`, never email alone. Agri Field owns memberships, roles, project access and marketplace permissions.
- **Why / how:** Support linked identities and multi-organization users without provider-defined business authority. Worker validates tokens then resolves internal identity. Explicitly model linking, recovery, revocation, consent, deletion and export. Machine identities are separate scoped principals.
- **Alternatives:** Provider subject as permanent business ID; email matching; provider organization roles as authority.
- **Opportunity:** Provider migration and shared identity across mobile, web and marketplace.
- **Risks:** Account takeover, duplicate accounts, stale offline authorization.
- **Status / confidence:** Direction adopted / Medium.
- **Validation:** Issuer/subject mapping, secure linking, refresh/revocation, recovery, role matrix, offline expiry and machine credential tests.
- **Revisit when:** Provider/regulatory needs expose lifecycle gaps.
- **Accountable:** Backend/security.

### AF-009 — Identity provider comparison
- **Decision:** No final provider selection. POC Clerk and WorkOS on the actual Expo app and Worker; retain Supabase Auth as an alternative only if materially advantageous.
- **Why / how:** Clerk has a documented Expo integration; WorkOS is attractive for enterprise SSO. Compare the same flows: Android sign-in/callback, secure persistence, refresh, logout, linking, Worker verification, revocation and multi-org authorization.
- **Alternatives:** Clerk, WorkOS, Supabase Auth, custom auth.
- **Opportunity:** Mobile onboarding with future enterprise SSO and provider portability.
- **Risks:** Pricing, Expo support, SSO needs, regional processing and lock-in.
- **Status / confidence:** POC required / Low.
- **Validation:** Working builds, lifecycle/token tests, pricing and enterprise requirement scorecard; no provider secrets in app.
- **Revisit when:** POC or institutional customer requirements change fit.
- **Accountable:** Mobile/backend with product/security.

### AF-010 — MapLibre mobile renderer candidate
- **Decision:** Evaluate MapLibre React Native as preferred replacement candidate for the current Google-specific react-native-maps path; do not migrate until native compatibility and reliability gates pass.
- **Why / how:** Potential renderer portability, styling and offline-region capability. First decouple renderer, style/tile loading, GPS and geometry states. Then test exact Expo SDK 57 / RN 0.86.3, New Architecture, config plugin and custom Android build.
- **Alternatives:** Current Google provider; other commercial SDKs; Leaflet web; OpenLayers advanced web GIS.
- **Opportunity:** Replaceable renderer, regional map sources and offline packs.
- **Risks:** Native compatibility, low-end performance, tile/style/glyph/sprite supply and licensing.
- **Status / confidence:** POC required / Low.
- **Validation:** Android build/launch, online rendering/attribution, GPS denied/off, manual editing without GPS, style failure recovery, memory/performance and offline completeness.
- **Revisit when:** POC fails or licensed alternative materially outperforms.
- **Accountable:** Mobile/mapping engineering.

### AF-011 — GeoJSON WGS84 canonical geometry
- **Decision:** Use WGS84 GeoJSON for plot boundaries across mobile, Worker and web.
- **Why / how:** Portable contract independent of renderer. Store stable plot ID, geometry version, source mode, GPS accuracy/trace, timestamps and validation state. Server validates coordinates, ring closure, polygon structure, self-intersections, complexity and project scope; overlap, containment, touching and duplicates have distinct policies.
- **Alternatives:** Renderer-specific format; proprietary GIS object; database representation as API contract.
- **Opportunity:** Reuse for web maps, exports, reporting, remote sensing and integrations.
- **Risks:** Large geometries, antimeridian, coordinate order and expensive spatial checks.
- **Status / confidence:** Direction adopted / Medium.
- **Validation:** Shared client/Worker fixtures including malformed, self-intersecting, holes, multipolygon, antimeridian, complexity and concurrency.
- **Revisit when:** Measured spatial workloads justify specialized internal representation.
- **Accountable:** Mapping/backend engineering.

### AF-012 — Manual and GPS boundary capture
- **Decision:** Support manual tap/edit and GPS walk-the-perimeter; neither depends on the other.
- **Why / how:** GPS can be unavailable or inaccurate. Manual mode supports add/move/remove, undo/redo and close. GPS mode records fixes with accuracy/time and pause/resume/finish. Preserve raw trace and distinguish measured from manual vertices. Label area/perimeter as approximate until server validation.
- **Alternatives:** GPS-only; manual-only; map camera center as measured coordinates.
- **Opportunity:** Usable across different devices and field conditions, with provenance for later analysis.
- **Risks:** False precision, poor GPS, invalid polygons and confusion between draft and verified boundaries.
- **Status / confidence:** Direction adopted / Medium.
- **Validation:** GPS denied/off, poor accuracy, interrupted recording, manual capture, edit/reopen/restart and field usability.
- **Revisit when:** Field study proves a mode unsafe or unhelpful.
- **Accountable:** Mobile/mapping and field UX.

### AF-013 — Licensed map source and offline packs
- **Decision:** Offline regional maps are a requirement, but provider and format remain undecided. Do not bulk-prefetch public OSM standard tile services.
- **Why / how:** Renderer does not provide map data or redistribution rights. Use replaceable source adapter; packs must include style, tiles, glyphs, sprites, attribution, source/license, version and integrity. Keep pack storage separate from business SQLite/evidence.
- **Alternatives:** Public OSM endpoints for bulk offline use; hosted commercial provider; self-hosted; PMTiles/MBTiles or other formats.
- **Opportunity:** Regional coverage, controlled download size and provider portability.
- **Risks:** Licensing, coverage, storage, bandwidth, updates and maintenance.
- **Status / confidence:** POC required / Low.
- **Validation:** Terms review, Ethiopia target-region coverage, offline completeness, interrupted/resumed download, checksum/version, storage cleanup and attribution.
- **Revisit when:** Coverage, terms or costs fail target-region needs.
- **Accountable:** Mapping/platform and legal/procurement.

### AF-014 — Evidence integrity and R2 lifecycle
- **Decision:** Preserve originals where required; upload compressed derivatives without destructively replacing originals. Continue Worker/R2 controlled lifecycle.
- **Why / how:** Evidence must be trustworthy and retry-safe. Metadata/provenance in D1, bytes in R2, hashes and lifecycle states explicit; verify provenance, size and hash before retry adoption. Watermarks are optional derivatives.
- **Alternatives:** Binaries in D1; overwrite on retry; destructive compression; separate media backend.
- **Opportunity:** Auditability for verification, traceability and institutional reporting.
- **Risks:** Cost, sensitive metadata, partial failures and retention.
- **Status / confidence:** Direction adopted / Medium.
- **Validation:** Interrupted/repeated upload, mismatched hash/provenance, review-before-upload, access, derivative integrity and retention.
- **Revisit when:** New evidence classes or law require a different lifecycle.
- **Accountable:** Backend/evidence and privacy/security.

### AF-015 — External navigation first
- **Decision:** Deep-link to supported external navigation apps (e.g. Organic Maps/OsmAnd) with device-map fallback. Embedded turn-by-turn routing is deferred.
- **Why / how:** Avoid owning routing engines and regional routing data before need is proven.
- **Opportunity:** Agents navigate without Agri Field maintaining routing infrastructure.
- **Risks:** Deep-link variation and external offline map setup.
- **Status / confidence:** Direction adopted / Medium.
- **Validation:** Target Android versions, app installed/absent, coordinate safety and fallback.
- **Revisit when:** Field evidence shows external navigation blocks completion.
- **Accountable:** Mobile engineering.

### AF-016 — Independent web mapping renderer
- **Decision:** Leaflet candidate for basic web mapping; OpenLayers only if advanced GIS formats/projections become real requirements.
- **Why / how:** Web and native rendering needs differ; share GeoJSON, IDs, validation and Worker authorization, not renderer implementation.
- **Opportunity:** Independent web/mobile evolution.
- **Risks:** Editing parity and projection differences.
- **Status / confidence:** Direction adopted / Medium.
- **Validation:** Cross-client geometry round-trip, authorization parity, performance and accessibility.
- **Revisit when:** Required web GIS exceeds Leaflet's practical limits.
- **Accountable:** Web/mapping engineering.

### AF-017 — AI and remote sensing later
- **Decision:** Defer advanced AI, NDVI, deforestation and predictive recommendations until data quality, coverage, consent and validation exist.
- **Why / how:** Outputs depend on provenance, ground truth, resolution and timing. Record source/date/resolution/model or rule version/processing/uncertainty/review. Human review for consequential recommendations.
- **Alternatives:** AI-first; opaque automated eligibility, compliance or treatment decisions.
- **Opportunity:** Verified longitudinal data and geometry support monitoring and differentiated intelligence.
- **Risks:** Bias, weak ground truth, stale imagery, false confidence, liability and privacy.
- **Status / confidence:** Deferred / Medium.
- **Validation:** Specific use case, benchmark against field observations, false-positive/negative measures, human review and user value.
- **Revisit when:** Sufficient quality data and validated high-value use case exist.
- **Accountable:** Product/data science/agronomy experts.

### AF-018 — Marketplace later, separately authorized
- **Decision:** Preserve future digital-resource and commercial goods/services marketplace direction; defer transactions until demand is validated.
- **Why / how:** Separate buyer/seller/publisher/service profiles and marketplace permissions from field-project permissions. Transactions introduce payments, fulfillment, disputes, refunds, tax and regulatory obligations.
- **Alternatives:** Marketplace at launch; marketplace as core product; no ecosystem transactions.
- **Opportunity:** New revenue and network effects after trusted user base exists.
- **Risks:** Cold start, fraud, logistics, regulation and distraction.
- **Status / confidence:** Deferred / Low.
- **Validation:** Buyer/seller interviews, repeated unmet transaction, willingness to transact, operating responsibility and unit economics.
- **Revisit when:** Repeated demand and viable operating model are evidenced.
- **Accountable:** Product/business development and legal/payments.

### AF-019 — Regional governance and residency
- **Decision:** Design for regional isolation and portability without prematurely creating one database per country. Verify applicable law and actual provider capabilities before production processing.
- **Why / how:** Residency may involve processing, logs, backups, evidence, analytics, support, keys and subprocessors—not only database location. Keep global identity directory minimal; classify data and map flows.
- **Alternatives:** Assume one global deployment is compliant; database-per-country immediately.
- **Opportunity:** Regional expansion, institutional trust and lower migration risk.
- **Risks:** Legal uncertainty, provider-region limitations and operational complexity.
- **Status / confidence:** Conditional / Low.
- **Validation:** Qualified Ethiopia legal review of Proclamation No. 1321/2024 and applicable rules; provider location/contract review; data-flow map; country matrix; backup/restore and regional exit plan. Repeat for each country.
- **Revisit when:** Legal advice, customer contract or provider capability requires regional separation.
- **Accountable:** Legal/privacy and platform/security.

### AF-020 — Exit readiness through governance
- **Decision:** Maintain IP ownership, open-source license inventory, data rights, contracts, security evidence, runbooks, API contracts and exportability as normal discipline.
- **Why / how:** Reduces customer risk and improves partnership, investment, acquisition and provider/customer portability. Farmer/personal data remains subject to legal and contractual duties; it is not unrestricted property to sell.
- **Alternatives:** Buyer-specific features; postpone governance until a transaction.
- **Opportunity:** Easier diligence, enterprise procurement and strategic optionality.
- **Risks:** Overhead and documentation without operational practice.
- **Status / confidence:** Direction adopted / Medium.
- **Validation:** Diligence simulation, license scan, IP/contract review, restore drill, security evidence and export test.
- **Revisit when:** New jurisdiction, investor/customer requirement or transaction.
- **Accountable:** Leadership, engineering and legal.

## 4. Cross-cutting validation gates

| Gate | Evidence | Pass condition |
|---|---|---|
| V1 Static/repository | Typecheck, lint, dependency/config, migration and secret checks | Exact commit passes; warnings explained |
| V2 Automated behavior | Unit, integration, API, authorization, concurrency and migration tests | Critical and negative/security cases pass |
| V3 Native/runtime | Exact Android build, install, launch, permissions, background/foreground and storage | No crash/block on supported devices |
| V4 Field workflow | Farmer → plot → survey → evidence → queue → sync → supervisor review | Complete online/offline and after restart |
| V5 Resilience | Interrupted writes/uploads, retries, stale tokens, conflicts, low storage/device loss | No silent loss, duplicate apply or false success |
| V6 Security/privacy | Tenant isolation, least privilege, local data protection, consent, retention, audit | Negative cases fail closed; obligations documented |
| V7 Legal/regional | Counsel, data-flow map, provider terms, residency and subprocessor review | Requirements understood and implementable |
| V8 Commercial | Field observation, buyer interviews, pilot usage, budget and willingness-to-pay | Real problem and credible buyer/value shown |
| V9 Release provenance | Exact source SHA, profile, artifact, workflows and device evidence | Claims trace to same source and artifact |

### Required milestone report
- Repository/static: branch, exact SHA, changed files and results.
- Automated: exact workflow runs and test totals.
- Native/device: artifact and what was actually tested on a physical device.
- Backend: local/preview/production environment identified explicitly.
- Security/privacy/legal: passed, pending, not assessed.
- Commercial: participant type, sample size, observed behavior and limitations.
- Unverified: explicit hypotheses and remaining gaps.

## 5. Opportunity and leverage map

| Foundation | Near-term leverage | Later opportunity |
|---|---|---|
| Trusted farmer/plot/observation records | Less duplicate work; better reporting | Traceability and longitudinal intelligence |
| Offline capture/sync | Fieldwork in low-connectivity areas | Reusable offline capabilities |
| Evidence provenance/review | Auditability and quality assurance | Certification and institutional verification |
| Plot geometry/mapping | Field coverage and boundary capture | Remote sensing and spatial analysis |
| Organization/project authorization | Secure multi-team deployments | Institutional integrations and partner APIs |
| Country/configuration packs | Faster program setup | Repeatable multi-country expansion |
| Shared account, separate profiles | Easier user lifecycle | Optional marketplace ecosystem |
| APIs and exportability | Customer integrations | Partner distribution and strategic optionality |

## 6. Explicit guardrails

- Farmers recorded by agents do not need accounts by default.
- Identity provider does not own Agri Field business authorization.
- SQLite is not the shared system of record.
- A drawn polygon is not automatically survey-grade or verified.
- Local overlap checks are not project-wide authoritative checks.
- Do not bulk-prefetch public OSM standard tile endpoints.
- MapLibre does not itself provide free map data or redistribution rights.
- Do not add Postgres/PostGIS without measured requirements and an explicit decision.
- Do not build embedded routing, AI or marketplace ahead of validated need.
- Do not assume Cloudflare execution or database region automatically satisfies data-residency law.
- No production D1 access/migration, production deployment, ownership backfill, merge or branch closure without separate review and authorization.

## 7. Immediate validation backlog

1. **Mobile reliability:** reproduce/fix reported Map field screen exit; decouple map, GPS and geometry states; verify farmer, survey, evidence and queue workflows through restart.
2. **Data/sync integrity:** review atomic local outbox, state transitions, conflict recovery, authorization expiry and device-loss behavior.
3. **Identity POC:** compare Clerk and WorkOS on the actual Expo app and Worker boundary; include price and enterprise requirements.
4. **MapLibre POC:** exact package/plugin/New Architecture/Android build and runtime; retain current map path until proven.
5. **Map data/licensing POC:** compare target-region coverage, offline rights, attribution, pack completeness, storage and costs.
6. **Regional governance:** obtain qualified Ethiopia legal review and verify Cloudflare processing/storage/backup/support arrangements before real production personal data.
7. **Field pilot:** observe agents and supervisors completing the full core workflow; measure reliability and time saved.
8. **Commercial discovery:** test organization buyer, budget owner, pricing basis and repeatable onboarding.
9. **Later capabilities:** revisit intelligence, remote sensing, marketplace and embedded routing only when their triggers are met.

## 8. Review and change control

- Update when a decision is adopted, validated, superseded or rejected.
- Record date, author/role, old/new status, evidence links, impact and revisit trigger.
- Preserve historical reasoning; do not rewrite old decisions as if new evidence had always been known.
- A POC applies only to tested versions, devices, provider plan, region and workflow.
- Re-review after material SDK, provider, legal, scale or customer changes.
- Link implementation specifications and test reports rather than duplicating them.

## 9. Related documents

- [Mobile product specification and roadmap](./MOBILE_PRODUCT_SPECIFICATION_AND_ROADMAP.md)
- [Repository README](../README.md)

**Current conclusion:** The field-first/offline-first direction and separation of client, identity, authorization, data and evidence responsibilities are coherent. Highest-impact uncertainties are identity provider fit, native map rendering and licensed offline map supply, regional data governance, and actual buyer demand. Reduce these uncertainties while stabilizing the core field workflow; do not broaden the feature surface prematurely.


## 10. Mapping renderer decision — 2026-12-04

**AF-021 — MapLibre primary, Google Maps optional**

- **Decision:** Use MapLibre React Native as the primary native mobile renderer. Google Maps remains a possible optional provider for a later separately configured build; it is not the default and does not block field capture.
- **Rationale:** Avoid making core field capture depend on Google Maps API provisioning/billing while preserving a future provider option. Keep GeoJSON, geometry lifecycle, GPS provenance, local persistence, validation and Worker authorization renderer-independent.
- **Technical fit:** Current MapLibre React Native documentation states React Native >=0.80 and New Architecture support; Expo integration requires the MapLibre config plugin and a native rebuild. This is version-compatible in principle with the app's Expo SDK 57 / React Native 0.86.3 baseline, but exact package, plugin, prebuild and Android runtime compatibility remain to be tested.
- **Map data boundary:** MapLibre is a renderer, not a tile/style service or offline data license. Provider selection, attribution, regional coverage, glyphs/sprites, caching and offline redistribution rights are separate decisions.
- **Google key handling:** Android Maps SDK client keys are embedded in the native app and must be restricted by package name, signing certificate and enabled APIs. The supplied demo key is not a production credential and must not be committed. A future Google adapter should be build-time optional until both native implementations are proven.
- **Current status:** Direction adopted; implementation pending. Current mobile source still imports `react-native-maps` and forces `PROVIDER_GOOGLE`. No MapLibre native build or Android device test has yet been performed.
- **Validation required:** Package peer/version audit; New Architecture check; Expo config-plugin resolution; clean prebuild; Android native build; online style and attribution; geometry rendering/editing; GPS-denied/manual capture; save/reopen/restart; then licensed offline pack completeness with network disabled.
- **Risks / revisit triggers:** Native build incompatibility, unacceptable memory/performance on target devices, poor offline provider coverage/terms, or a customer requirement for Google-specific functionality.
- **Related:** [Mobile mapping specification, section 15](./MOBILE_PRODUCT_SPECIFICATION_AND_ROADMAP.md#1510-mobile-renderer-decision--maplibre-primary-google-optional).

## 11. Reusable Field Platform decisions — 2026-12-07

### AF-022 — Reusable Field Operations and Intelligence Platform; agriculture first
- **Decision:** Formalize Agri Field as a reusable Field Operations and Intelligence Platform. Agriculture is the first commercial specialization and validation domain, not the platform's architectural boundary. Preserve three reuse paths: multi-commodity agricultural configuration, selected horizontal sector specializations, and governed field-execution services for external platforms.
- **Why / how:** The reusable operational pattern is organization-authorized work performed by distributed people at real-world locations, using structured tasks/forms, observations, evidence, offline capture, synchronization, review and result delivery. This pattern can serve different domains without forcing their business entities or regulatory rules into one model.
- **Product structure:** Agri Field remains the product identity at this stage. The shared Field Platform foundation supplies generic operational capabilities. Agri Field Agriculture composes that foundation with farmer/farm/plot/crop/harvest/sourcing domain capabilities. Future sector specializations compose the same foundation with their own domain modules. Field Execution Services is a later capability, not a new immediate product.
- **Architecture boundary:** Shared primitives include organizations/projects, memberships, users and service principals, teams, assignments, tasks, locations, versioned forms/templates, observations, evidence, offline sync, review, audit, reporting and governed APIs. Sector modules own domain entities and lifecycles. A common Location is not a Farm, Plot, Asset or MonitoringSite; a generic Task is not a regulated inspection or domain decision.
- **Configuration vs extension vs integration:** Configuration changes bounded supported behavior (terminology, fields, forms, units, roles, navigation and reports); extension adds a domain model/lifecycle; integration exchanges scoped information with an external authority. Do not create an unrestricted app builder or universal workflow engine. Version configurations and preserve the exact version used by each assignment.
- **Sequencing:** Stabilize and sell agriculture first; validate another commodity through configuration; validate one non-agricultural sector with a real sponsor; then validate external-platform execution with a narrow partner integration. Design for reuse now without delaying P0/P1 reliability work or implementing speculative sector packs.
- **Alternatives:** Agriculture-only architecture; one generic universal entity model; separate copied apps per sector; premature microservices.
- **Risks:** Over-abstraction before repeated patterns exist; sector-specific safety/privacy/regulatory rules being incorrectly generalized; configuration sprawl; customer-specific forks; platform scope diluting the first commercial product.
- **Status / confidence:** Direction adopted / Medium. This is a strategic and architectural direction, not proof of implementation or market demand.
- **Validation:** Demonstrate second-commodity configuration without a core-engine fork; demonstrate one distinct sector reusing field execution without agriculture schema leakage; preserve tenant isolation, domain validation, offline behavior, evidence provenance and exportability.
- **Revisit when:** Two or more real deployments reveal that the shared primitives create more complexity than reuse, or a sector/customer requirement materially changes the domain boundaries.
- **Accountable:** Product/platform architecture with agriculture domain and future sector experts.

### AF-023 — External Field Execution Services boundary
- **Decision:** Plan a governed API through which an authorized external platform can request field execution, track its task and receive a scoped, reviewed result. Do not implement a general partner marketplace, billing engine or unrestricted white-label suite now.
- **Why / how:** External platforms may need field agents, offline capture, evidence and supervisor review without building those capabilities themselves. Agri Field should execute the requested field operation while the external platform retains authority over its own business records and decisions.
- **Contract direction:** Request → Validate → Accept/Reject → Assign → Execute → Review → Deliver → Acknowledge → Reconcile. Future resources include partner/service principal, execution request, task, assignment, versioned template, execution, evidence reference, review decision, result package and webhook delivery.
- **Security requirements:** Separate machine/service identities from human identities; use scoped, revocable credentials; enforce tenant/project/partner/task/purpose authorization server-side; use idempotency and correlation IDs; version schemas; authorize evidence separately; authenticate webhooks; retry and reconcile delivery; audit the complete request-to-result lifecycle.
- **Offline boundary:** External API availability must not be required to continue already authorized offline fieldwork. Queue and reconcile partner status/result delivery without misrepresenting local completion as server acceptance or partner acknowledgement.
- **Authority boundary:** External platform remains authoritative for its business decisions (e.g. insurance, payment, eligibility, regulatory determinations). Agri Field reports captured observations, evidence and review status; it does not claim authority it does not possess.
- **Commercial options:** Per accepted request, completed execution, approved result, enterprise license or embedded capability may be evaluated only after service levels, support costs, liability, volume and willingness to pay are validated.
- **Alternatives:** Direct external database access; sharing human credentials; external platform controlling internal Agri Field records; launching a public API marketplace immediately.
- **Risks:** Unauthorized access, replay/duplicate requests, evidence leakage, webhook loss, disputes over task acceptance/completion, support/liability and cross-border data processing.
- **Status / confidence:** Direction adopted; implementation deferred / Medium for architectural rationale, Low for commercial model.
- **Validation:** One trusted partner pilot must prove scoped authentication/authorization, request idempotency, accepted/rejected states, assignment, offline execution, supervisor review, evidence authorization, result delivery, webhook retries/acknowledgement, reconciliation, audit and contractual data-purpose boundaries.
- **Revisit when:** A named external platform has a funded use case, accountable owner, approved data-sharing terms, service-level expectations and a pilot cohort.
- **Accountable:** Platform/API engineering, product, security/privacy and partner owner.

### AF-024 — Versioned sector and commodity configuration
- **Decision:** Support bounded, versioned configuration for repeatable variation; use domain extensions for genuinely different entities and lifecycles.
- **Why / how:** Commodity and sector differences are not all the same kind of difference. Coffee grades or crop-stage labels may be configuration; an asset maintenance lifecycle or livestock animal identity requires a domain extension. Configuration must not silently change historical records or in-progress tasks.
- **Configuration scope:** Supported terminology, form/template definitions, allowed fields, units/conversions, evidence requirements, roles, assignment rules, navigation and reporting. Every assignment/execution pins the configuration and template versions it was issued with.
- **Guardrails:** Validate schemas server-side; scope configuration to the appropriate tenant/domain pack; record author, version and effective time; support migration/compatibility rules; reject unsupported arbitrary executable logic. Avoid customer-specific forks and a universal no-code workflow engine.
- **Status / confidence:** Direction adopted / Medium; implementation scope must be proven against repeated customer requirements.
- **Validation:** Compatibility tests for historical submissions, offline clients with stale templates, version upgrades, authorization changes and export; demonstrate a second commodity without duplicating core field execution.
- **Revisit when:** Repeated configuration complexity indicates a first-class domain extension is needed or configuration is causing unacceptable operational burden.
- **Accountable:** Product/platform architecture and domain owners.

### Additional validation gates for reuse

| Gate | Evidence | Pass condition |
|---|---|---|
| V10 — Commodity reuse | Two commodity workflows using the same field foundation | Second commodity requires configuration/domain rules, not a copied field engine |
| V11 — Horizontal reuse | One sponsored non-agricultural pilot with distinct domain entities | Shared task, form, evidence, offline, review and audit capabilities work without agriculture schema leakage |
| V12 — External execution | One trusted partner end-to-end request/result integration | Scoped request, idempotent task creation, offline execution, reviewed result, controlled evidence, authenticated delivery and reconciliation all pass |



### Blueprint reference

The implementation-aware capability map and module-boundary guidance for AF-022–AF-024 and V10–V12 are documented in [`REUSABLE_FIELD_PLATFORM_CAPABILITY_AND_DOMAIN_ARCHITECTURE.md`](./REUSABLE_FIELD_PLATFORM_CAPABILITY_AND_DOMAIN_ARCHITECTURE.md). The blueprint distinguishes observed repository behavior from target architecture and is not permission to implement future task/partner schemas without their own reviewed contracts.


### AF-025 — Buyer Intelligence and Origin Evidence; Farm Passport read model (proposed, deferred)

- **Decision proposal:** Add a supplier-controlled buyer disclosure capability composed over existing Farm/Plot, Field Operations, Evidence and versioned Intelligence records. Farm Passport is a governed read model, not a second canonical farm database or a new authority for identity, production, evidence or certification.
- **Authority boundaries:** Existing domain owners remain authoritative. Buyer access is a separate business authorization relationship, not inferred from authentication, shared farm identity, field-project membership or identity-provider organization claims.
- **Authorization contract:** Worker evaluates buyer organization, supplier approval, farm/record scope, exact disclosed fields, purpose, validity and revocation. Expiry, revocation and viewed/exported scope are auditable. Cached views must not silently extend permission.
- **Provenance contract:** Every disclosed fact carries source, responsible organization, recorded/observed/updated dates, status, evidence references, method/version where applicable, confidence/data quality and limitations.
- **Visibility:** Separate public discovery, buyer-approved disclosure and restricted data. Personal/contact data, sensitive exact coordinates, private project data, commercial terms and disputes remain restricted absent separate lawful authorization.
- **Evidence:** Preserve originals and integrity references. Buyer reports, redactions, watermarks and resized files are derivatives linked to originals.
- **Regional governance:** International buyer access does not authorize offshore processing or transfer. Require field-by-field and service-by-service data-flow review and qualified Ethiopian legal advice before production cross-border processing.
- **Claims boundary:** Farm Passport is not proof of EUDR compliance, certification, carbon stocks, carbon-credit eligibility, land title, committed supply or complete chain-of-custody. External authorities retain their own determinations.
- **Status / confidence:** Proposed / deferred / Low. Not approved for Release 1 and not implemented. Commercial willingness to pay, buyer workflow, legal basis, residency and repository contracts remain unvalidated.
- **Validation required:** Supplier/buyer interviews and paid-pilot evidence; exact repository domain/schema/API inspection; authorization negative tests; expiry/revocation/cache tests; evidence lineage tests; legal and residency review.
- **Revisit when:** Release 1 field foundation is reliable and a supplier plus real buyer validate the workflow and budget owner.
- **Accountable:** Product, backend/security, evidence/privacy and commercial leads.
- **Related:** [Buyer Intelligence and Origin Evidence specification](./BUYER_INTELLIGENCE_AND_ORIGIN_EVIDENCE_SPECIFICATION.md); [master product plan](./MASTER_PRODUCT_CAPABILITY_REPOSITORY_IMPLEMENTATION_PLAN.md).
