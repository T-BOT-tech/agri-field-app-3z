# Agri Field — Master Product, Capability & Repository Implementation Plan

**Status:** Consolidated planning authority; implementation status must be refreshed from repository evidence  
**Version:** 1.0  
**Strategy baseline:** 4–5 December 2026  
**Engineering evidence snapshot (7 December 2026):** `main` at `e57e2d4c3e5152f4f7d4a3df93e11348818008c8`; PR #25 head at `93e6edcb1554d16b759e6a0b93e29c985dbfeea6` (open draft; physical Android acceptance remains outstanding). This is a dated snapshot, not a claim that these refs remain current; refresh them before implementation or release decisions.

## 1. Purpose and authority

This document consolidates the business strategy, product vision, original repository implementation roadmap and live engineering evidence into one traceable execution plan. It is not a replacement for detailed specifications or architecture decisions.

Use this authority order:

1. **Final Business, Product and Implementation Strategy (4 December 2026):** commercial choices, customer priorities, market sequence, validation and delivery economics.
2. **Product Vision, Concept Model & Transformation Strategy v1.0 (5 December 2026):** long-term product direction, capability composition, domain boundaries and architecture principles.
3. **This master plan:** reconciles those decisions into capabilities, delivery horizons, dependencies, acceptance gates and repository work.
4. **MOBILE_PRODUCT_SPECIFICATION_AND_ROADMAP.md:** detailed mobile product behavior and mobile release requirements; remains in force and is reconciled here, not discarded.
5. **ARCHITECTURE_DECISION_AND_VALIDATION_REGISTER.md:** authority for architecture decisions, alternatives, evidence and validation status.
6. **Live repository, tests, CI, runtime and release evidence:** sole authority for whether implementation is actually complete. Planning documents and old branch names do not prove implementation.

If sources conflict, preserve the commercial direction from the business strategy, architecture boundaries from the product vision and architecture register, and actual implementation truth from current code and test evidence. Record unresolved conflicts instead of silently choosing.

## 2. Product and business direction

### 2.1 Long-term direction

Agri Field is the first specialized product on a broader **Field Operations and Intelligence Platform** direction. The long-term platform may serve multiple field-intensive sectors, but agriculture is the first specialization and the initial product must solve a concrete agricultural operations problem before cross-industry expansion.

The product is a connected operational layer for people, farms, field activities, evidence and supply-chain information. It is not a universal ERP, CRM, accounting suite, unrestricted workflow builder or autonomous AI platform.

The architecture combines:
- A shared foundation for organizations, projects, users, teams, field agents, assignments, activities, geospatial records, forms, evidence, offline synchronization, review, audit and reporting.
- Specialized sector capabilities, beginning with agriculture.
- Customer and operating-model configuration for terminology, forms, fields, units, roles, navigation and reporting.
- Independent integrations with explicit ownership and acknowledgement boundaries.

### 2.2 Initial commercial product

The first commercial product is **Agri Field Operations**:
- Organizations are the paying customers.
- Field agents are the primary mobile users.
- Supervisors and project managers coordinate and review work.
- Farmer accounts are optional; an agent can register and serve a farmer who has no account, smartphone or connectivity.
- Ethiopia is the initial commercial beachhead and first validation market. In parallel, assess selected African markets, partners, regulatory requirements and localization readiness where capacity permits; commercial launch in each market remains gated by customer demand, operating readiness and compliance evidence. Parallel preparation does not mean simultaneous or uncontrolled launches.

Initial target customer groups:
- Private exporters, processors, aggregators and contract-farming operators.
- Funded agricultural programmes.
- Agricultural service providers and input distributors.
- Cooperatives and unions.
- Public programmes later, subject to procurement and governance requirements.
- Farmers as optional direct participants, not a prerequisite for the agent workflow.

Coffee, sunflower and horticulture/produce aggregation are candidate verticals to validate with customers. Do not hard-code a crop specialization before field interviews and pilot evidence support it.

The SunGold / RTI Ethiopia expression-of-interest opportunity and its 20 December 2026 deadline are market-sounding context, not a guaranteed contract. An indicative MVP ceiling of approximately USD 50,000 is not a confirmed budget or commitment.

### 2.3 Commercial validation sequence

- **Days 1–30:** identify 20 target organizations and complete 10 substantive customer interviews.
- **Days 31–60:** secure 5 design partners, qualify 2–3 paid pilots where justified, and run at least one real field operation.
- **Days 61–90:** convert at least one pilot into recurring use and demonstrate repeatable onboarding.

Treat these as validation targets, not achieved outcomes. Update them only with dated customer evidence.

Commercial model: implementation-led vertical SaaS initially, with intelligence and services added only after repeatable operational value is demonstrated.

Do not scale sales or deployment before offline recovery, synchronization, evidence integrity and access control have been proven together in realistic field conditions.

### 2.4 Open-core, international expansion and ecosystem strategy

- **Open-core direction:** Agri Field is intended to combine an open, interoperable foundation with commercially operated and supported capabilities. This is a product/business direction, not a decision to publish every repository or expose every service. The exact software license, public/private repository split, contribution policy, hosted-versus-self-managed boundaries and publication schedule require a separate explicit decision; do not imply that these have already been selected.
- **Parallel international strategy:** maintain Ethiopia as the first commercial beachhead while conducting bounded parallel discovery and readiness work in selected African markets. Do not equate parallel preparation with launching everywhere at once. Market entry remains conditional on paying-customer evidence, local delivery capacity, legal/regulatory review, data governance and support readiness.
- **Ecosystem standardization:** build toward documented, versioned and interoperable APIs, data definitions, identifiers, conformance expectations and portable exports. Do not claim formal standards-body adoption or certification unless it is independently achieved.
- **Commercial boundary:** implementation, configuration, hosted operations, enterprise support, integrations and validated advanced services may be commercial offerings. Preserve clear data portability and customer authority boundaries; do not monetize farmer or organizational data through unapproved secondary use.

## 3. Product operating model

The core operating loop is:

**Organize → Register and map → Plan and assign → Execute and capture → Synchronize and verify → Understand and act.**

The first product should make this loop dependable for agricultural field operations, rather than maximizing the number of screens or modules.

### 3.1 Shared foundation

- Organization, project, user, team and field-agent context.
- Assignment and activity coordination.
- Geospatial records and GPS capture.
- Versioned forms and configurable field schemas.
- Evidence capture, metadata, provenance and storage lifecycle.
- Offline local persistence, outbox, synchronization and recovery.
- Validation, review, conflict handling and audit.
- Operational reporting and controlled APIs/webhooks.

### 3.2 Agriculture specialization

- Farmers, households and farmer groups where required.
- Farms and plots with validated geospatial boundaries.
- Crops, seasons and production context.
- Field observations, inspections and surveys.
- Extension and advisory interactions.
- Production monitoring, harvest and collection records.

### 3.3 Configurable operating models

Initially support internal organization/project operations. Contractor/service-provider and partner-network models may follow after core boundaries are stable.

Configuration may vary terminology, forms, fields, units, roles, navigation and reporting. Compose reusable capabilities; do not build an unrestricted app builder or universal workflow engine.

## 4. Domain ownership and non-negotiable boundaries

- Agri Field owns field activity, observations, field records and their evidence/provenance.
- The backend is authoritative for authentication, organization/project scope, authorization, validation, shared record versions, synchronization acknowledgement, evidence access and audit.
- Local SQLite is a durable device working store and outbox, not shared-system authority.
- External systems retain ownership of their commercial decisions and records, including payment, accounting, inventory, logistics, procurement, settlement and regulatory determinations unless a separately approved integration contract explicitly says otherwise.
- Geometry capture alone is not a deforestation or regulatory compliance assessment. Unknown remains UNKNOWN until a trusted assessment supplies evidence.
- UI state must never be treated as proof of server acceptance, payment, inventory, tenant scope, delivery, review or completion.

Integration contract: **Request → Execute → Return → Acknowledge → Reconcile.** Use versioned schemas, external IDs, correlation IDs, authentication, idempotency, retries, reconciliation, explicit acknowledgement and auditable evidence.

## 5. Reliability, offline and evidence requirements

Offline capability is essential for nearly all core fieldwork.

### 5.1 Offline behavior

- Required assignments, forms and reference data are available offline after an authenticated refresh.
- Farmer registration, plot capture, forms, observations and evidence drafts survive app close and restart.
- Mutations are persisted transactionally with stable IDs and idempotency keys.
- Sync is safe to retry and cannot silently duplicate or overwrite shared records.
- Interrupted uploads and sync operations can resume or reconcile.
- The UI distinguishes local save, queued, uploading, received, applied, conflict, rejected and failed.
- A record is not described as synchronized until the server confirms application.
- A submission is not described as reviewed or verified until the responsible authority records that state.
- A locally saved evidence file is not described as uploaded or accessible until the server confirms committed storage.
- App restart must not silently resume GPS recording.

### 5.2 Evidence provenance

Where relevant, each evidence/field record should retain:
- Stable record ID and organization/project scope.
- Agent identity and attribution.
- Capture timestamp and location metadata.
- Schema/version information.
- Evidence references and content integrity metadata.
- Validation and review state.
- Sync attempts and server acknowledgement history.

Distinguish observed from verified, estimated from measured, submitted from reviewed, and locally saved from server acknowledged.

### 5.3 Security and governance

Before commercial scale, define and validate:
- Legal basis and consent where applicable.
- Data controller/processor roles and permitted purposes.
- Access, membership, identity and revocation behavior.
- Retention, export, correction, deletion and withdrawal processes.
- Secondary use and sharing restrictions.
- Offline authorization expiry and stale-device behavior.
- Cross-border processing, residency and subprocessors.
- Backups, restore testing and incident response.

## 6. Delivery horizons

### Horizon 1 — Dependable first commercial product

Deliver a dependable mobile field workflow, offline recovery, sync, evidence, farmer/farm/plot records, agent execution, supervisor review and pilot reporting. This horizon is the priority until a real operation can be completed without data loss or false success.

### Horizon 2 — Repeatable product

Improve onboarding, reusable agricultural capabilities, configurable operations, country localization and Ethiopia-specific integrations. Validate repeatability with multiple organizations before broadening the market.

### Horizon 3 — Platform expansion

Introduce additional sectors and operating models, richer intelligence, advanced analytics and a broader integration ecosystem only when the shared foundation and domain boundaries have been proven.

## 7. Capability programmes and sequencing

| Programme | Scope | Priority / dependency |
|---|---|---|
| P0 — Platform reliability | App stability, authentication/session boundary, tenant/project isolation, offline database, sync, idempotency, conflict recovery, evidence integrity, migrations, audit, security | Foundational; gates every commercial pilot |
| P1 — Core field operations | Agent experience, farmer registration/search, farm and plot capture, surveys/forms, observations, evidence, field visits | First product workflow; depends on P0 |
| P2 — Agricultural operations | Crops/seasons, inspections, production monitoring, extension, harvest/collection | After dependable P1 |
| P3 — Operational management | Teams, assignments, supervisor review, exceptions, coverage and operational reporting | Build alongside validated P1 needs; avoid complex role expansion prematurely |
| P4 — Configurable operating models | Reusable capability composition, terminology/forms/fields/units/roles/navigation/reporting configuration | After repeated customer patterns emerge |
| P5 — Country expansion | Country packs, localization, units, data requirements, integrations and operational readiness | Ethiopia is the first commercial beachhead; assess selected African markets in parallel, but launch each only with validated demand, local operating capacity and compliance readiness |
| P6 — Agricultural intelligence | Quality indicators, crop monitoring, advisory, model-assisted insights with human review | Depends on reliable, governed field data |
| P7 — Integrations and ecosystem | Versioned APIs, webhooks, external system adapters and partner capabilities | Only with clear domain ownership and customer use cases |
| P8 — Buyer Intelligence and Origin Evidence | Supplier-controlled Farm Passport, provenance-backed buyer disclosures, evidence room and controlled reports | Deferred until reliable farm/plot/evidence foundations, authorization, legal/residency review and buyer demand validation |

Avoid premature full logistics, inventory/accounting, continuous GPS tracking, complex role matrices, multi-industry dashboards, elaborate billing and generalized analytics.

## 8. Repository implementation traceability

Every capability tracked in the repository roadmap or issue tracker must have:

1. Capability ID and programme.
2. Business outcome and target user.
3. Product behavior and explicit non-goals.
4. Domain owner and external-system boundaries.
5. Dependencies and delivery horizon.
6. Repository modules/files and relevant API/schema contracts.
7. Offline behavior and recovery semantics.
8. Security, tenancy, privacy and governance requirements.
9. Automated tests and manual/device validation.
10. Acceptance criteria and evidence links.
11. Status, last verified commit and verification date.

Use stable capability IDs; do not renumber or delete existing work merely to make the plan look cleaner.

### 8.1 Status definitions

- **Implemented:** code exists on the current target branch and required automated tests pass; manual/native requirements are separately marked as verified only when evidence exists.
- **Partial:** meaningful code exists, but acceptance criteria, integration, runtime validation or reliability gates remain incomplete.
- **Planned:** agreed scope without implementation evidence.
- **Blocked:** cannot safely proceed due to an explicit dependency, decision, environment or validation gap.
- **Unverified:** use as an evidence qualifier, not as a substitute for the four delivery statuses.

A passing unit test does not prove native device behavior. A dry-run does not prove production deployment. A migration harness does not authorize production database access. A draft PR is not a released capability.

## 9. Initial engineering priorities

1. Complete the mobile mapping lifecycle: restore, autosave, explicit retry, manual drawing, GPS pause/resume, save handoff, repeated edits and restart recovery.
2. Validate native Android launch, MapLibre rendering and GPS/manual mapping on a real device or a suitable Android preview build. Collect crash traces for any reproduced failure.
3. Prove the complete offline field loop: farmer → plot → survey/observation → evidence → restart → sync → server acknowledgement → review/reconciliation.
4. Revalidate auth/session, tenant/project isolation, evidence access and sync recovery across the integrated stack.
5. Inspect and reconcile legacy branch-only work by code behavior and tests; do not cherry-pick obsolete implementations solely because a branch has unique commits.
6. Reconcile implementation status against current code, CI, runtime and release evidence.
7. Only then broaden agricultural operations and pilot readiness.

Batch compatible implementation changes and run integrated validation before creating an Android preview build. Do not create a preview build for every small update. Confirm EAS project configuration, build availability and any cost/quota implications before initiating a build; no paid build without explicit approval.

## 10. Acceptance gates

### Gate A — Mobile and mapping reliability
- Android app launches and navigates repeatedly without startup crash.
- Mapping opens with GPS denied or unavailable.
- Manual drawing supports at least three points, polygon validation, save, reopen and edit.
- GPS capture starts, pauses, resumes and stops without stale callbacks or orphan subscriptions.
- Autosave failure is visible and retryable; stale route work cannot write into another plot.
- Failed restore does not overwrite or erase the saved boundary.
- Plot save and draft deletion are atomic on the actual SQLite transaction implementation.
- Restart does not silently resume GPS capture.

### Gate B — Offline field loop
- Agent can register/find a farmer, map a plot, complete a form/observation and capture evidence offline.
- Data survives process termination and device restart.
- Reconnection safely synchronizes without duplicate records or silent overwrites.
- Server acknowledgement and application states are explicit and auditable.
- Conflicts, rejected records and interrupted evidence uploads are recoverable.

### Gate C — Organization pilot readiness
- Authenticated user and organization/project scope are enforced server-side.
- Role and membership revocation behavior is documented and tested.
- Evidence access and audit history are controlled.
- Retention, export, correction/deletion, consent and incident procedures are defined.
- A real field team can be onboarded and supported with documented operating procedures.

### Gate D — Repeatability and expansion
- Multiple organizations demonstrate repeatable setup and field workflows before product generalization.
- Configuration does not fork or duplicate core capability ownership.
- Country-specific behavior is isolated in validated country packs/adapters.
- Intelligence and external integrations preserve provenance, review and acknowledgement boundaries.

## 11. Document reconciliation and maintenance

- This file is the consolidated product/capability/repository execution roadmap.
- MOBILE_PRODUCT_SPECIFICATION_AND_ROADMAP.md remains the detailed mobile specification and mobile release plan. Its requirements should be mapped into P0/P1 and the relevant capability IDs during the next documentation pass.
- ARCHITECTURE_DECISION_AND_VALIDATION_REGISTER.md remains the decision authority. Add or update decisions there when an architecture choice changes; do not duplicate the register here.
- Existing P0 implementation documents remain historical/detail references until their status and unique requirements have been reconciled. Do not mass-delete or rename them.
- Keep business targets and customer validation separate from engineering completion.
- Update implementation status only after inspecting the current branch, tests, CI, runtime evidence and release records. Include commit SHA and date for every material status change.
- Review this plan after each integrated milestone, not after every small commit.

## 12. Current evidence snapshot — refreshed 5 December 2026 (after PR #28 merge)

This is a dated checkpoint, not a permanent claim. Refresh it before using it for a release decision. Live GitHub refs, exact-head CI and runtime evidence supersede older PR descriptions and historical branch notes.

### Main and PR #24 — foundational platform work

- PR #24, **Add D1 migration compatibility harness and harden tenant-scoped field operations**, was merged into `main` using a merge commit.
- PR #24 merge commit: `30461f18b886d3442d8c91e1e33ac001d348b870`.
- The exact pre-merge PR head `0de6c31f03471445cbe9dcd28860f1066b2271bb` passed Worker CI #47557413940, Mobile CI #47557413959 and Web CI #47557413980.
- Worker CI: 16 test files, 191/191 tests; SQLite migration compatibility, Wrangler local D1 migration flow and isolated D1 runtime integrity checks passed. Mobile CI: 15 test files, 101/101 tests. Web typecheck and production build passed.
- The consolidated master plan and its cross-references are now on `main`.
- P0-01B operator-reviewed ownership mapping and backfill remain incomplete. P0-02 still requires route-by-route review. Passing local/isolated tests do not authorize production D1 inspection or migration.

### PR #25 — mapping lifecycle and GPS reliability

- PR #25 remains open and draft at head `b07305ef2a700d1e8dbb71fcd82b96da0a7f6d46`; branch `fix/p0-map-draft-lifecycle-20261205`; base `main`.
- It was retargeted to `main` after PR #24 merged. It is no longer stacked on an open feature PR.
- Live comparison against main `835466025b889e7fcce4043166ac4caa7c187aba`: 22 commits ahead and 16 behind; the effective PR diff remains seven mobile/mapping files. GitHub reports the PR as clean/mergeable. The additional commits on main since the shared ancestor are documentation/release-governance changes, not mapping code.
- Mobile CI #47557180620 passed at the exact head: 16 test files, 107/107 tests. The non-production Cloudflare Workers Build `87215104-2e04-45e6-a41c-21bec500be14` passed Worker tests (191/191) and Wrangler `deploy --dry-run`.
- The latest mapping change prevents a delayed retry from writing an older failed snapshot after a newer autosave has succeeded or replaced the failure.
- Keep this PR draft until native Android MapLibre launch/rendering, GPS/manual mapping and the integrated offline workflow are validated. Unit tests do not prove native device behavior. No current-head EAS APK exists.

### PR #26 — production Worker release safety

- PR #26, **Guard production Worker deployment and separate D1 migrations**, was merged to `main` using a merge commit `008ce29eedfd64ea3033c34bbc45a40a768c8798`.
- Exact PR head `b3aa5b524885cfd2eeb1dda69ed7feec1dae2855` passed Mobile CI #47558571786 and the Cloudflare non-production build `5bb045e6-7ec7-4895-bd57-901678858f64`. Worker tests: 16 test files, 191/191 tests. Wrangler `deploy --dry-run` completed.
- Production Worker deployment is now manual-only, requires an explicit confirmation input, uses Node.js 24.22.1 and repository-pinned pnpm/Wrangler, and no longer runs remote D1 migrations.
- The PR #24 merge triggered the old push-to-main deployment workflow once. It attempted the remote D1 command but Wrangler exited immediately because the workflow used Node.js 18; the Worker deployment step was skipped. No successful remote migration or Worker deployment occurred.
- After PR #26 merged, the new `main` commit did not trigger the old automatic deployment workflow. Cloudflare dashboard/build-trigger settings were not changed.

### PR #27 and PR #28 — documentation and branch organization

- PR #27, **Refresh master plan after foundational and release-safety merges**, merged to `main` as `8d6fdb4cf76af6a2dea96bc3ae76c3d0435b6c21`. Its Mobile CI passed on exact head `9b9cc6ae8c808b6ead0a3c654b4097518e2b80c6`.
- PR #28, **Finalize branch reconciliation and evidence snapshot**, merged to `main` as `835466025b889e7fcce4043166ac4caa7c187aba`. Its Mobile CI passed on exact head `c1eb5b22a744e2c0e93dff37262a80e66f8806e3`.
- PR #28 updated the branch register and master plan after PR #27 merged. This follow-up documentation reconciliation corrects the live PR #25 comparison to 22 ahead / 16 behind and records PR #28 as merged.
- Only PR #25 remains open. Historical branches were not deleted; no PR was closed without merge.

### Main CI after PR #28

- Main head: `835466025b889e7fcce4043166ac4caa7c187aba`.
- Mobile CI run `47559251080` completed successfully on this exact main SHA. Its `mobile` job completed successfully, including dependency installation and the mobile test step.

### Release and runtime evidence

- The EAS project ID is configured in `mobile/app.json`; `mobile/eas.json` defines internal APK profiles for `demo` and `preview`.
- Latest available EAS Android APKs belong to earlier commits using the previous `react-native-maps` implementation. No EAS build for the current MapLibre branch has been started.
- Build cost/quota availability has not been established; do not start a potentially billable build without explicit approval.
- Native Android MapLibre rendering, startup/navigation on the current native dependency set, GPS/manual mapping on a physical Android device, and the complete offline field workflow remain unverified.
- The current map style is a temporary development style. Production map style/tile provider, attribution, licensing and offline basemap availability remain unresolved.

### Repository organization and safety boundary

- PR #24, PR #26, PR #27 and PR #28 are merged. PR #25 remains the only open PR, in draft state, and targets `main`.
- Keep the merged foundational branch until PR #25 has completed native validation and reconciliation; do not delete it prematurely.
- Historical P0 branches remain untouched until each branch's unique behavior and tests are reconciled. Do not bulk-delete by age or commit count.
- No successful production D1 migration, ownership backfill, Worker deployment, Cloudflare dashboard/build-trigger configuration change, paid EAS build, or historical branch deletion was performed.
- A local/isolated D1 harness is not production D1 validation. A Wrangler dry-run is not a deployment. Passing unit tests do not prove native Android behavior.

## 13. Definition of success

The first product is successful when an agricultural organization can repeatedly onboard a field team, assign work, collect accurate farmer/farm/plot and activity data offline, preserve trustworthy evidence, synchronize and reconcile safely, supervise quality and use the resulting information to make operational decisions—with clear data governance and no false claims of completion or verification.

The platform expansion is successful only after that first operating model is repeatable and the shared foundation can support additional sectors without erasing domain boundaries.

## 14. Formal platform direction — reusable Field Operations and Intelligence Platform

**Decision:** Agri Field is being developed as a reusable **Field Operations and Intelligence Platform**. Agriculture is the first commercial specialization and validation domain, not the architectural boundary. The shared platform foundation must be capable of supporting (1) multiple agricultural commodities, (2) selected field-intensive domains in other sectors, and (3) authorized field-execution services requested by external software platforms.

This is a long-term product and architecture direction. It does **not** expand the immediate release scope or authorize building all sector packs, a general-purpose workflow builder, a public developer marketplace or a standalone field-services network now.

### 14.1 Product structure and naming

- **Agri Field** remains the product and platform identity for the current stage.
- The **shared Field Platform foundation** is the reusable operational core: organizations, identities and memberships, teams, assignments, locations, configurable forms, observations, evidence, offline persistence, synchronization, review, audit, reporting and governed APIs.
- **Agri Field Agriculture** is the first commercial specialization, composed from the shared foundation plus agricultural domain capabilities.
- Future sector specializations may compose the same foundation with their own domain models and rules. They must not be implemented as copies of the agricultural application.
- **Field Execution Services** is a future platform capability through which authorized external platforms can request field activities and receive approved results. It is not a separate product to launch during the first agricultural release.

### 14.2 Three reuse paths

1. **Vertical reuse — agriculture:** support coffee, sesame, wheat, horticulture and other validated commodities through shared agricultural capabilities and versioned commodity configurations. Commodity configuration may define product types, crop stages, units/conversions, quality attributes, sampling, transformation rules, evidence requirements and passport presentation. It must not fork the core field engine or hard-code one crop into shared records.
2. **Horizontal reuse — other sectors:** support selected domains such as infrastructure/asset inspection, utilities, environmental monitoring, quality/compliance inspection and programme monitoring. Reuse field execution primitives, not agricultural entities. Each sector owns its domain concepts, lifecycle, validation, retention and regulatory boundaries.
3. **Platform reuse — external execution:** allow an external platform to submit an authorized execution request, receive a task lifecycle and approved result, and retrieve only explicitly permitted evidence. The external platform retains authority for its own business records and decisions.

The order of commercial validation is agriculture first, another agricultural commodity second where demanded, then one carefully selected non-agricultural domain, followed by repeatable external-platform execution. These are sequencing priorities, not fixed dates or commitments to launch every domain.

### 14.3 Shared foundation and domain boundaries

The shared platform should provide bounded reusable primitives:
- Tenant/organization and project context, membership and authorization.
- Human users, service principals and partner-platform identities as distinct principal types.
- Teams, assignment, task scheduling and execution lifecycle.
- Locations, geospatial observations and references to sector-owned entities.
- Versioned forms/templates, structured observations and bounded configurable fields.
- Evidence metadata, secure file references, provenance, review and access decisions.
- Offline local persistence, durable outbox, synchronization, idempotency and reconciliation.
- Audit/event history, notifications, reporting and versioned APIs/webhooks.

Domain modules own concepts and rules such as Farmer, Farm, Plot, CropCycle, Harvest, CollectionBatch and ProcessingLot in agriculture; Asset, Facility, Inspection, Defect and WorkOrder in infrastructure; or Sample, MonitoringSite and EnvironmentalObservation in environmental work.

A common Location is not a substitute for a Farm, Plot, Asset or MonitoringSite. A generic Task is not a substitute for a domain event or regulated inspection decision. Shared primitives may reference domain entities through typed, scoped references; they must not flatten sector semantics into an untyped universal record.

### 14.4 Configuration, extension and integration

Keep three mechanisms distinct:

- **Configuration** changes supported behavior without changing domain ownership: terminology, navigation, form/template versions, allowed fields, units, assignment rules, evidence requirements and reports.
- **Extension** adds a new domain capability with its own data model, lifecycle, validation and tests.
- **Integration** exchanges scoped information with an external system under a versioned contract and explicit authority boundary.

Configuration is preferred for recurring variations, but it must remain bounded and validated. Do not build an unrestricted no-code app builder or universal workflow engine. A template/configuration version is immutable for an issued assignment; changes create a new version and must not reinterpret an in-progress or historical execution.

### 14.5 External field execution contract

The future Field Execution API should follow **Request → Validate → Accept/Reject → Assign → Execute → Review → Deliver → Acknowledge → Reconcile**.

Expected contract resources include:
- Partner/service principal and scoped grants.
- Execution request with partner reference, requested activity type, location/domain reference, priority, due window, template/version and permitted data purpose.
- Task and assignment lifecycle.
- Execution observations and evidence references.
- Review decision and result package.
- Correlation/idempotency keys, delivery attempts and webhook subscription/delivery records.

Minimum lifecycle semantics should distinguish requested, accepted, rejected, queued, assigned, in_progress, submitted, under_review, approved, returned_for_correction, completed, cancelled and expired. Exact states and transitions must be specified before implementation; not every request is guaranteed acceptance or completion.

Security and reliability requirements:
- Separate machine/partner credentials from human sign-in; use scoped, revocable service principals and least privilege.
- Enforce tenant, project, partner, task and purpose scopes server-side.
- Require idempotency and correlation IDs; repeated requests must not create duplicate work.
- Version request, template and result schemas; preserve the exact template version used by each execution.
- Authenticate webhook delivery, retry safely, record acknowledgements and provide reconciliation for missed events.
- Authorize evidence independently from task metadata; return expiring or otherwise controlled references rather than unrestricted storage access.
- Record who requested, accepted, assigned, performed, reviewed and received each operation.
- Define data controller/processor roles, permitted purpose, consent/legal basis, retention, correction, deletion, incident handling and cross-border processing contractually.
- The external platform remains authoritative for its own commercial, regulatory, financial, insurance, eligibility or operational decisions. Agri Field reports field execution and review states; it does not silently assume those decision rights.

Usage-based pricing, per-task billing, white-labeling and partner self-service onboarding are future commercial options. Do not implement billing or a public partner marketplace until execution volume, service levels, support costs, liability and willingness to pay are validated.

### 14.6 Architecture rules for reuse

- Keep one modular backend and a shared API boundary initially; do not create microservices solely to represent sector modules.
- Keep shared identity and authorization primitives separate from sector domain authorization. Partner machine identities are not human users.
- Keep tenant and organization data isolation explicit. Cross-organization or cross-platform sharing is purpose-limited, consented/authorized and auditable.
- Use typed domain references and versioned contracts rather than generic untyped payloads for core business records.
- Keep offline capture and sync independent of external platform availability. Partner API failure must not block local field execution already authorized for the agent.
- Store external IDs with issuer/system, scope and mapping provenance; never assume an external ID is globally unique.
- Preserve event time, record time, actor, organization, source, schema version, evidence references and correction history.
- Commodity and sector configurations must be tenant-scoped and versioned; a configuration change cannot silently alter historic records.
- Design export and portability from the beginning, while applying privacy, retention and contractual restrictions.

### 14.7 Delivery and validation gates

**Now — design for reuse, build agriculture:** stabilize the current mobile/Worker foundation; separate generic task/assignment, form/template, evidence and execution concepts from agricultural domain records where supported by current implementation; document typed boundaries and configuration versioning. Do not delay P0/P1 field reliability for speculative abstraction.

**Next — validate vertical reuse:** deliver one complete agricultural workflow, then prove a second commodity can be represented by configuration and bounded domain rules without duplicating the field engine.

**Later — validate horizontal reuse:** select one non-agricultural pilot with a real sponsor and distinct domain model. Demonstrate that the shared field execution, offline, evidence, review and authorization capabilities are reused while sector-specific entities and rules remain separate.

**Later — validate platform execution:** implement a narrow partner API with one trusted integration. Prove request idempotency, scoped authorization, task lifecycle, offline completion, evidence access, result delivery, retries, webhook acknowledgement and reconciliation. Only then evaluate broader partner onboarding or usage-based commercial terms.

A reuse claim is not accepted because the architecture diagram has generic boxes. Evidence must show:
- A second commodity configured without a fork of the shared engine.
- A second sector using shared execution primitives without agriculture-specific schema leakage.
- An external platform successfully requesting, tracking and receiving a scoped, reviewed execution result.
- Tenant isolation, authorization denial cases, audit, offline resilience and export/retention behavior tested at the relevant boundary.

### 14.8 Explicit non-goals and expansion triggers

Do not now build a universal workflow designer, generic ERP/CRM, all-industry data model, public API marketplace, partner billing engine, white-label product suite, unrestricted cross-tenant data network or sector packs without a committed use case.

Expand only when a named customer/partner, repeatable operating pattern, budget owner, domain expert and measurable acceptance criteria justify it. If a new sector requires materially different safety, legal, data residency or evidence rules, treat those as first-class design inputs rather than assuming the agriculture controls are sufficient.

This section formalizes the platform direction while preserving the existing agricultural-first commercial sequence and current P0/P1 engineering priorities.


### 14.9 Capability and domain architecture blueprint

The repository-level actual-versus-target mapping, module ownership boundaries, conceptual execution/API contracts, delivery sequence and reuse acceptance tests are maintained in [`REUSABLE_FIELD_PLATFORM_CAPABILITY_AND_DOMAIN_ARCHITECTURE.md`](./REUSABLE_FIELD_PLATFORM_CAPABILITY_AND_DOMAIN_ARCHITECTURE.md). That blueprint is subordinate to this master plan and must be refreshed against the active branch before implementation; it does not authorize schema or production changes.


## 15. Buyer Intelligence and Origin Evidence — proposed, deferred capability

Buyer Intelligence and Origin Evidence is a presentation, disclosure and workflow capability composed over existing Farm/Plot, Field Operations, Evidence and versioned Intelligence domains. **Farm Passport is a governed buyer-facing read model, not a second canonical farm database or evidence authority.**

- Supplier organizations select and approve farms, facts, evidence, buyer, purpose, exact scope and disclosure validity.
- Buyer organizations receive only the approved scope through a primarily web-based experience. Buyer membership never implies field-project access.
- The Worker enforces buyer organization, supplier approval, exact farm/record/field scope, purpose, expiry, revocation and audit server-side.
- Every disclosed fact retains source, responsible organization, timestamps, status, method/version where applicable, evidence references and limitations.
- Public discovery, buyer-approved disclosure and restricted information remain separate visibility classes.
- Original evidence and integrity references are preserved; watermarks, redactions and reports are derivatives linked to originals.
- Data residency and cross-border disclosure are policy gates across the full processing chain.
- Do not claim EUDR compliance, certification, carbon stocks, carbon-credit eligibility, land title, exportable supply or complete chain-of-custody from a Farm Passport alone.
- Supplier disclosure and buyer portal surfaces remain outside the Release 1 field-agent mobile critical path.

**Exit gate:** do not implement external buyer access until stable farm/plot identity, evidence provenance, scoped authorization, expiry/revocation, audit, legal/data-flow review and real buyer workflow validation pass. See [Buyer Intelligence and Origin Evidence specification](./BUYER_INTELLIGENCE_AND_ORIGIN_EVIDENCE_SPECIFICATION.md). This does not alter Release 1 acceptance criteria.


## Commercial model and buyer opportunity plan

The commercial packaging, revenue hypotheses, three-paying-organization milestone, go-to-market channels, Buyer Intelligence monetization paths, platform leverage map, metrics and validation gates are maintained in [Commercial Model, Buyer Opportunity & Go-to-Market Plan](./COMMERCIAL_MODEL_AND_GO_TO_MARKET_PLAN.md). Treat that document as a working commercial strategy; pricing and willingness to pay remain unvalidated. This does not authorize implementation of deferred Buyer Intelligence, marketplace, payments or external execution capabilities.
