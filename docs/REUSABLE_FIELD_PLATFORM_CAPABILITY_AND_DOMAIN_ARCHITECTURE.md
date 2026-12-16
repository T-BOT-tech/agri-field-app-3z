# Reusable Field Platform Capability and Domain Architecture Blueprint

**Status:** Target architecture and repository assessment  
**Date:** 7 December 2026  
**Authority:** Subordinate to the product vision, master capability/implementation plan and Architecture Decision and Validation Register. This blueprint explains how the direction maps to the current repository; it does not authorize production changes.

## 1. Purpose and governing decision

Agri Field is being designed as a reusable **Field Operations and Intelligence Platform**. Agriculture remains its first commercial specialization and the first domain in which the platform must prove reliable value.

The architecture is one product and one shared foundation with explicit sector-owned domain modules. Reuse is achieved through shared capabilities, bounded configuration, domain extensions and governed integrations—not by turning every sector record into a generic record or by maintaining a separate app fork for every commodity.

This document separates:
- **Observed implementation:** what is present in the repository reviewed for this blueprint.
- **Target boundary:** where capabilities should sit as the product evolves.
- **Validation required:** what must be demonstrated before a capability is called reusable or production-ready.

The assessment is based on the repository's current `main` tree and the source files inspected, including `mobile/src/core`, `mobile/src/features`, `shared/`, `worker/`, `worker/migrations/`, `worker/schema.sql` and `web/src/`. It is not a claim that every runtime path has passed physical-device acceptance.

## 2. Architectural shape

Start with a **modular monolith**: one mobile application, one web application and one Worker/API boundary, with explicit internal module ownership. Do not split into microservices merely to represent sectors.

```text
Mobile field client (offline-first)       Web workspace / supervisor views
              |                                         |
              +---------------- Authenticated API ------+
                                      |
                         Platform application boundary
                +---------------------+----------------------+
                |                     |                      |
        Identity & access      Work execution          Evidence & review
        org/project scope      tasks/assignments       evidence lifecycle
        human + service IDs    execution state         approval/audit
                |                     |                      |
                +---------------------+----------------------+
                                      |
                         Domain module boundary
                +---------------------+----------------------+
                |                     |                      |
          Agriculture            Future inspection       Future monitoring
          Farmer/Farm/Plot       Asset/Facility          Site/Sample
          CropCycle/Harvest      Inspection/Defect       Observation
          Batch/ProcessingLot    WorkOrder               MonitoringEvent
                |
          Commodity configuration
          coffee / sesame / sunflower / horticulture ...
                                      |
                     Integration adapters / partner API
                                      |
                     External systems remain authoritative
```

The diagram is a target boundary, not a description of fully implemented modules. The current code is still agriculture-shaped in several places.

## 3. Capability ownership model

### 3.1 Shared platform foundation

These capabilities are candidates for reuse across sectors because they describe *how fieldwork is organized and executed*, not what an agricultural or inspection record means.

| Capability | Owns | Must not own |
|---|---|---|
| Organization and project context | Tenant, workspace, project lifecycle and configuration scope | Sector-specific business entities |
| Human identity and access | Authenticated person, organization/project membership, roles and server-side permissions | Partner platform credentials or business-domain approval |
| Service identity (future) | Revocable machine principal, partner grant, purpose and scopes | Human user profile or field-agent session |
| Work management (target) | Task, assignment, assignee, due window, execution state | Farmer, plot, asset or regulatory determination |
| Form/template runtime | Versioned form definition, field types, validation rules and immutable assignment version | Universal data model or unrestricted no-code workflow |
| Field execution | Start, capture, save, submit, resume and completion metadata | Sector-specific interpretation of observations |
| Location primitives | Coordinates, geometry references, capture accuracy and spatial metadata | Farm/plot/asset identity |
| Evidence service | Binary object, content hash, metadata, provenance, controlled access and lifecycle | Decision that evidence proves legal or commercial compliance |
| Offline and synchronization | Local persistence, outbox, retries, idempotency, conflict preservation and server acknowledgement | Silent conflict overwrites or partner availability dependency |
| Review and audit | Reviewer, decision, reason, timestamps and immutable audit trail | Sector authority decisions outside delegated scope |
| Reporting and delivery | Scoped read models, exports, result package and delivery status | Unrestricted cross-tenant data access |
| Integration boundary | Versioned API contracts, mappings, webhook delivery and reconciliation | Becoming the system of record for an external platform |

**Implementation status:** organization/project/user membership, project authorization, audit, sync events, conflict records, evidence metadata/storage, survey schemas and mobile offline queues have concrete implementation footprints. Generic task/assignment, generic execution lifecycle, first-class service principals, generic review workflows and partner result delivery are not yet established as shared platform modules.

### 3.2 Agriculture domain module

Agriculture owns the meaning, lifecycle and validation of agricultural records. Initial entities should remain explicit and typed:

- Farmer (a beneficiary/person record; no default farmer login or smartphone dependency).
- Farm and Plot (including ownership/management relationship, boundary geometry and provenance).
- CropCycle and CropObservation.
- Input/Activity records where needed by the actual operating model.
- Harvest and CollectionBatch.
- ProcessingLot and links to shipment/sourcing records where commercially validated.
- Agricultural traceability and sourcing evidence references.

The repository currently contains `farmers`, `plots`, `surveys` and `survey_schemas`; mobile features include farmer capture/listing, plot mapping and survey forms. Existing plot geometry and survey proof/validation logic are agricultural domain behavior, even where low-level geometry or hashing utilities can be reused.

Do not rename a generic Location into a Plot or treat every observation as a Survey. Do not imply that a captured record, evidence upload or Agri Field review is an official certification or regulator-issued decision.

### 3.3 Commodity configuration

Coffee is the first reference commodity, not a hard-coded product boundary. A commodity profile may configure:
- Terminology and localized labels.
- Supported crop/variety attributes and units.
- Versioned forms, required fields and validation.
- Evidence requirements and assignment templates.
- Operational stages and reports.
- Optional traceability attributes and export mappings.

Configuration is tenant/project scoped, versioned and immutable for historical executions. A new commodity should not require a fork of the shared task, offline, evidence or review engine. If it introduces a genuinely different lifecycle or domain entity, that is an extension—not a pile of configuration flags.

### 3.4 Other sector modules

A future sector plugs into shared execution capabilities while owning its own domain vocabulary and rules.

| Example sector | Sector-owned entities | Reused platform capabilities |
|---|---|---|
| Infrastructure / asset inspection | Asset, Facility, Inspection, Defect, WorkOrder | Assignment, geospatial capture, forms, evidence, offline sync, review |
| Utilities | NetworkAsset, Meter/ServicePoint, FieldVisit, Fault | Assignment, location, evidence, offline sync, audit |
| Environment | MonitoringSite, Sample, EnvironmentalObservation, MonitoringEvent | Location, versioned forms, evidence, chain of custody where required, review |
| Development programme monitoring | ProgrammeActivity, BeneficiaryReference, IndicatorObservation | Project/team/task, forms, evidence, approval, reporting |

These are illustrative extension points, not approved near-term product commitments. Each sector needs its own domain expert, safety/regulatory model, evidence rules, privacy review and paying-customer validation.

## 4. Repository assessment: actual versus target

Status terms: **Present** means an identifiable implementation exists; **Partial** means useful pieces exist but the target capability is incomplete or domain-bound; **Planned** means a target boundary with no adequate implementation found; **Not evidenced** means the inspected source did not establish it.

| Repository area | Observed implementation | Reuse classification | Assessment |
|---|---|---|---|
| `shared/types.js`, `schemas.js`, `survey-validation.js`, `plot-geometry.js`, `evidence-manifest.js`, `crypto.js` | Shared workspace package consumed by mobile and Worker; entity/table maps, survey schemas/validation, plot geometry, evidence proof helpers | Mixed: shared technical primitives plus agriculture-specific rules | **Partial.** The package is shared by runtime, but some exported concepts are agriculture-specific. Separate generic primitives from agricultural domain contracts only when a second use case exists. |
| `mobile/src/core/database.js` | Expo SQLite persistence, scoped database filename by authenticated user/project, domain tables and durable queues | Offline platform foundation with agriculture-shaped tables | **Partial.** Strong offline foundation; current local schema is not a generic field-execution store. |
| `mobile/src/core/sync-manager.js`, `conflict-client.js` | Authenticated sync, retry/recovery, idempotency, conflict preservation | Shared platform capability | **Present / partial.** Reusable pattern exists; entity support and server contracts remain limited to current entity types. |
| `mobile/src/core/field-workflow.js`, evidence feature and queue tests | Durable evidence queue, content hash, metadata/binary upload, recovery and survey manifest attachment | Shared evidence mechanics plus survey-specific attachment | **Partial.** The upload lifecycle is reusable; generic evidence-to-execution linkage and policy are not fully separated. |
| `mobile/src/features/farmers`, `mapping`, `forms` | Farmer UI, MapLibre plot workflow, GPS trace, survey form renderer | Agriculture domain | **Present** for the current agricultural workflows; not sector-neutral. |
| `mobile/src/features/sync` | Local queue and conflict review screens | Shared platform UX candidate | **Partial.** Existing sync UI can inform reusable review states; generic task-review workflow is not established. |
| `worker/auth.js`, `worker/index.js` | Token authentication, organization/project authorization, project listing and authenticated API routing | Shared platform boundary | **Present / partial.** Backend is the authority for access; verify every endpoint's tenant/project scoping and policy before reuse claims. |
| `worker/operational-api.js` | Resource API for farmers, plots and surveys | Agriculture domain | **Present** but explicitly agricultural; not a generic CRUD API to extend with arbitrary sector records. |
| `worker/index.js` sync ingest | Supported entities FARMER, PLOT, SURVEY and SCHEMA; validates survey proof/schema and plot geometry | Agriculture-specific sync contract | **Partial.** Idempotency, tenant checks and conflict handling exist; generic execution/task events are absent. |
| `worker/evidence-api.js`, evidence tables/migrations | Evidence metadata/upload and evidence review/conflict handling | Shared evidence service candidate | **Partial.** Keep evidence authorization and retention separate from task metadata; confirm R2 binding/runtime deployment before operational claims. |
| `worker/schema.sql`, migrations | Organizations, users, projects, project_members, farmers, plots, surveys, schemas, sync queue/events, conflicts, evidence and audit | Mixed platform + agriculture | **Partial.** Foundation tables coexist with domain tables. Legacy ownership/backfill and migration gates remain important; do not infer that schema is ready for generic sector onboarding. |
| `web/src/lib/api.ts`, web app/components | Web API client and dashboard/plot UI components | Supervisor/web presentation | **Partial.** Web presence exists; complete cross-sector supervisor workspace is not evidenced. |
| `mobile/src/features/marketplace`, `marketplace_templates` schema | Marketplace client/template structures | Separate/uncertain product capability | **Not a shared-core dependency.** Do not expand this into partner marketplace or billing as part of the platform refactor. |
| Partner service principals, generic task/assignment API, sector registry, generic execution result package, authenticated webhooks | No sufficient implementation identified in reviewed source | Future platform capabilities | **Planned / not evidenced.** Design only until a named integration and pilot justify delivery. |

This assessment must be refreshed against the active branch before implementation work. A directory or schema table is not proof of a complete user-facing workflow or production readiness.

## 5. Target module boundaries in the existing monorepo

Keep the current deployment topology. Evolve code ownership in-place rather than creating packages pre-emptively.

| Current location | Target responsibility | Boundary guidance |
|---|---|---|
| `shared/` | Small cross-runtime contracts and deterministic utilities | Keep platform-neutral IDs, versioning, schema primitives and evidence hashing here only when multiple modules consume them. Move farmer/plot/survey semantics into an agriculture-owned module when justified. |
| `mobile/src/core/` | Client infrastructure: database lifecycle, auth session, API client, sync coordinator, evidence queue | No screen-specific or sector business rules in core. Keep SQLite transaction and tenant/project isolation guarantees. |
| `mobile/src/features/` | User-facing domain and platform features | Group shared work execution/evidence/sync UX separately from agriculture farmer/plot/survey screens when generic task execution is actually introduced. |
| `worker/auth.js` and API routing | Authentication, tenant/project scope and policy enforcement | Keep backend authoritative. Add partner/service principal authentication as a distinct mechanism, not as a fake human user. |
| `worker/operational-api.js` | Current agriculture resource API | Preserve explicit farmer/plot/survey contracts. Do not convert its allowlist into arbitrary table/field access. |
| `worker/evidence-api.js` | Evidence metadata, object storage authorization and review lifecycle | Generalize linkage to typed execution/domain references without weakening content verification or scoped access. |
| `worker/migrations/`, `schema.sql` | Versioned platform + domain persistence | Add new tables additively after migration tests, ownership mapping and data governance review. Keep agriculture entities explicit. |
| `web/` | Organization/project supervisor and reporting workspace | Build on shared API contracts; do not let web become an alternate authority for business state. |

A possible future folder layout (illustrative, not a migration task) is:

```text
shared/
  platform/        # stable cross-runtime primitives/contracts
  agriculture/     # farmer, plot, crop-cycle, harvest, traceability contracts
mobile/src/
  core/            # database, auth, API, sync, device services
  features/
    work/          # task assignment and execution UX
    evidence/      # reusable capture and queue UX
    review/        # reusable review-state UX
    agriculture/   # farmer, plot, crop and sourcing workflows
worker/
  platform/        # org/project, authorization, task, audit, sync
  domains/
    agriculture/   # farmer/plot/survey and future agricultural lifecycle
  integrations/    # partner adapters and outbound delivery
```

Do not perform this folder move before a second domain or a concrete maintainability need demonstrates the boundary. Naming alone does not create modularity.

## 6. API and data-contract principles

### 6.1 Internal shared execution contract (target)

A future task/execution contract should be explicit and typed. Minimum conceptual fields:

- Task: `task_id`, `organization_id`, `project_id`, `domain_type`, `activity_type`, `status`, `priority`, `due_at`, `template_id`, `template_version`, `created_by`.
- Assignment: `assignment_id`, `task_id`, `assignee_type`, `assignee_id`, `assigned_at`, `accepted_at`, `expires_at`.
- Execution: `execution_id`, `task_id`, `actor_id`, `started_at`, `submitted_at`, `execution_status`, `schema_version`.
- Domain reference: typed pair such as `{ domain: "AGRICULTURE", entity_type: "PLOT", entity_id: "..." }`; validate that reference through the owning domain module.
- Evidence reference: `evidence_id`, content hash, capture metadata and authorization scope. The binary itself is not embedded in a task payload.
- Review: `review_id`, `execution_id`, `reviewer_id`, `decision`, `reason`, `reviewed_at`.

These are conceptual fields, not a final schema. Exact lifecycle states, uniqueness, foreign keys, deletion semantics and retention rules require a separate reviewed contract before migration.

### 6.2 External field-execution API (future)

Keep the lifecycle: **Request → Validate → Accept/Reject → Assign → Execute → Review → Deliver → Acknowledge → Reconcile**.

Every request needs a partner-scoped idempotency key, correlation ID, declared purpose, tenant/project scope, typed domain reference, requested activity, location/context, template version and due window. A request can be rejected or expire; acceptance is not implied.

The partner result should include a versioned execution summary, typed observations, review status, evidence references, timestamps, provenance and correction history. Deliver through authenticated webhooks and/or pull API; record attempts, acknowledgements and reconciliation state.

Security rules:
- Service principals are separate from human identities and are revocable.
- Enforce tenant, project, partner, task and purpose scopes on every read/write.
- Idempotency must cover request creation and delivery retries.
- Evidence authorization is independent of permission to read task metadata.
- Do not expose local SQLite data or allow arbitrary partner-created mobile tasks.
- Offline work already assigned and authorized must continue if the partner platform is unavailable.
- External platform remains authority for its own business, financial, legal and regulatory decisions.

## 7. Delivery sequence and guardrails

### Phase 0 — stabilize the current agricultural field workflow (now)

1. Complete P0/P1 map lifecycle and Android runtime acceptance.
2. Verify GPS permission/accuracy and manual polygon fallback.
3. Prove atomic local save, app restart recovery and scoped database isolation.
4. Prove sync idempotency, conflict preservation/review and evidence upload recovery.
5. Complete the farmer → plot → survey/evidence → sync → supervisor review journey.

Do not pause these items to rename packages or abstract the data model.

### Phase 1 — extract only proven shared seams

After Phase 0, document and test the boundaries already present:
- Authenticated organization/project context.
- Offline outbox and conflict lifecycle.
- Evidence capture, hash, upload, authorization and review.
- Versioned form/template runtime.
- Audit and reporting read models.

Keep existing API behavior stable. Extract shared code only when a real second consumer exists or a clear reliability/security benefit is demonstrated.

### Phase 2 — complete agricultural lifecycle and commodity reuse

Add agricultural concepts such as crop cycle, harvest, collection batch and processing lot only against validated customer workflows. Prove a second commodity profile (for example sesame or sunflower) using versioned configuration and explicit domain rules without duplicating the field execution engine.

### Phase 3 — one horizontal sector pilot

Select one non-agricultural sponsor and one bounded workflow (for example asset inspection). Add only the sector module and validations needed for that pilot. Acceptance must prove no Farmer/Plot/Crop concepts leak into the inspection domain and no duplicated offline/evidence engine is required.

### Phase 4 — one external execution integration

Only after an identified partner and contract: implement a narrow service principal, request/acceptance contract, assignment lifecycle, result delivery, webhook authentication/retry and reconciliation. Validate legal basis, controller/processor roles, retention, data residency, liability and support costs.

## 8. Reuse and quality acceptance tests

| Gate | Required evidence |
|---|---|
| Tenant boundary | A user/service principal cannot read or mutate another organization/project's task, domain record or evidence, including by changing IDs or replaying requests. |
| Identity boundary | Human user and partner service principal have separate credentials, permissions, audit identities and revocation behavior. |
| Offline execution | Assigned work can be captured and safely resumed after process termination and loss of network; partner outage does not block authorized work. |
| Idempotency | Replayed sync, request and webhook deliveries do not duplicate records, tasks, evidence or result packages. |
| Conflict integrity | Concurrent updates preserve both versions and require an authorized resolution; no silent last-write-wins for critical domain data. |
| Template versioning | An execution retains the exact template version assigned; later edits do not reinterpret historical submissions. |
| Evidence integrity | Content hash, capture provenance, storage authorization and review status remain independently verifiable. |
| Vertical reuse | A second commodity can be configured without a fork or change to generic offline/sync/evidence mechanics. |
| Horizontal reuse | A second sector completes a real workflow with its own domain model and reuses shared work/evidence/review primitives. |
| External execution | One partner can request, track and receive an authorized, reviewed result with retry, acknowledgement and reconciliation. |
| Portability/governance | Export, correction, retention, deletion and cross-border sharing behavior are documented and tested for the pilot's data. |

## 9. Explicit non-goals

This blueprint does not authorize:
- A universal entity/table model or arbitrary CRUD endpoint.
- An unrestricted no-code workflow builder.
- Immediate microservices, separate apps or customer-specific forks.
- Generic task/assignment schema migrations before the workflow is designed and validated.
- A public API marketplace, partner marketplace, billing engine or white-label suite.
- Marketplace or finance/payment product expansion.
- Production authentication cutover, user migration, D1 data migration or production deployment.
- Treating Agri Field evidence as an official certification or external platform decision.

## 10. Decisions required before implementation

Before any generic task/assignment schema or partner API is implemented, record decisions for:
1. Whether task and assignment are separate aggregates and who may transition each state.
2. Whether assignments can target a person, team or external service and how reassignment/cancellation works.
3. Which domain reference types are permitted and how domain modules validate them.
4. Form/template publication, compatibility and immutable version rules.
5. Review authority, correction loops and finality semantics.
6. Evidence visibility, retention, deletion/legal hold and signed-reference lifetime.
7. Partner identity issuer, grant lifecycle, scope model, rate limits and incident revocation.
8. Event delivery guarantees, webhook signing, retry schedule, acknowledgement and replay.
9. Data residency and cross-border processing constraints for each customer/partner.

**Conclusion:** The repository already contains meaningful reusable foundations—organization/project authorization, scoped offline SQLite, sync/idempotency/conflict handling, evidence queues and shared runtime utilities—but its operational records and much of its API remain agriculture-specific. The correct next move is to stabilize and validate the agricultural workflow, then extract proven shared seams and add a second domain only when a real customer validates the need.


## 11. Strategic consistency review against the approved direction

**Review status:** Provisional consistency review against the strategic decisions and source excerpts available in the project context. The complete dated source strategy files were not located as standalone documents in the current repository or accessible Library results during this review. This section records the known approved decisions and identifies the remaining source-document verification gate; it does not claim a line-by-line audit of unavailable originals.

### 11.1 Strategic anchors that govern this blueprint

1. **Product identity:** Agri Field is an open-core, global Field Operations and Intelligence Framework / Platform and ecosystem—not merely an Ethiopia-only agriculture app. Agriculture is the first commercial specialization and validation domain, not the architectural limit.
2. **Openness:** Adopt the selected `open_core` direction. Keep the commercial boundary explicit: open specifications, interoperable data contracts and appropriate developer interfaces can support ecosystem adoption, while hosted services, enterprise capabilities, implementation, support and advanced services may remain commercial. The exact open-source license, repository split and publication policy require separate approval; "open-core" does not itself mean that all source code or customer data is public.
3. **International expansion:** Preserve the selected `parallel` expansion posture. This means evaluating and preparing more than one strategically relevant market in parallel where evidence and capacity justify it—not launching everywhere, setting country-count targets or skipping country-specific legal, residency, partner and operational gates. Ethiopia remains the initial commercial beachhead.
4. **Standardization:** Preserve the selected `ecosystem` ambition. Prefer documented, versioned, interoperable contracts and conformance expectations over a closed, customer-specific product or a single vendor's proprietary schema. Do not claim formal standards-body adoption or certification without evidence.
5. **Commercial sequence:** Implementation-led agricultural SaaS first, with organizations as paying customers and field agents as primary mobile users. Exporters, processors, aggregators and contract-farming operators are primary customer hypotheses; funded programmes and other participants remain relevant segments. Validate payer, budget owner, repeatability and willingness to pay.
6. **Operating model:** Organizations own their workspaces and records. Farmers are beneficiaries and do not need default accounts or smartphones. Sharing between organizations is explicit, purpose-bound and auditable.
7. **Authority and governance:** Agri Field owns its field-operation records and evidence workflow, but does not become the authority for land ownership, commodity certification, export authorization, payment settlement, financing or another external platform's business decisions. Preserve consent, purpose limitation, data minimization, retention, export, deletion and jurisdiction-aware processing.
8. **Business independence:** Build a durable independent business and retain the option to partner, license or be acquired. Do not add speculative features, compromise farmer/data rights or accelerate marketplace/payments merely to improve hypothetical exit value.

### 11.2 Consistency corrections and interpretation rules

- **Open-core is a product/business strategy, not a code-layout instruction.** The modular monolith and explicit domain boundaries in this blueprint are compatible with open-core, but the public/private component boundary, licenses, contribution governance, SDK publication and support model must be decided separately.
- **Ecosystem interoperability is more than REST endpoints.** Future work should include stable identifiers, documented schemas, versioning and deprecation policy, export/import, event/webhook contracts, integration adapters and conformance tests. External specifications may be adopted selectively; avoid claiming compliance until tested.
- **Parallel expansion does not override local governance.** Market research, partner discovery, regulatory assessment, language/localization and deployment feasibility can proceed in parallel. Customer data processing and commercial launch in each country remain individually gated.
- **Agriculture-first is a delivery order, not a sector lock-in.** Do not create an inspection or monitoring product before a sponsor validates it; equally, do not hard-code farmer/plot concepts into the shared foundation.
- **The mobile-first/offline-first rule remains binding.** The reusable architecture cannot make the mobile field workflow depend on continuous connectivity, external partner uptime or a web-only process.
- **Marketplace, finance and payments remain separate capabilities.** Their future integration must not grant marketplace users access to private project/farmer data or make Agri Field a financial authority.
- **Data is governed evidence, not an unrestricted asset.** Any intelligence, aggregation, export, partner access or future commercial use must have an explicit lawful purpose, permissions and retention basis.
- **Exit readiness is hygiene, not a roadmap driver.** Maintain provider portability, documented contracts, IP/license records, customer agreements and governance evidence as the business matures; prioritize customer value and product-market fit.

### 11.3 Review disposition

| Strategic decision | Blueprint disposition | Required follow-through |
|---|---|---|
| Open-core | Clarified here; detailed operating model not defined | Separate license, open/private boundary and contribution-governance decision |
| Global framework / ecosystem | Consistent; interoperability requirements strengthened | Define published contract and conformance policy when a real integration needs it |
| Parallel international expansion | Clarified to prevent sequential-only interpretation or uncontrolled launches | Country readiness gates and parallel market assessment |
| Agriculture first | Preserved | Continue current agricultural workflow and customer validation |
| Ethiopia initial market | Made explicit | Keep first commercial validation and legal/data-residency work Ethiopia-grounded |
| Organization customer / agent user / farmer beneficiary | Preserved | Validate payer and permissions with actual pilot organizations |
| External authority boundaries | Preserved | Integrate; do not replace official or partner systems |
| Independence with acquisition optionality | Added as governance principle | No speculative exit-driven features |

**Source verification gate before merge:** compare this section and the four PR #32 documents against the exact approved 4 December 2026 business/product/implementation strategy and 5 December 2026 Product Vision v1.0. Confirm that no newer user-edited version supersedes either. If the originals contain a more specific decision, the user-designated 5 December vision controls product/platform direction, while the 4 December strategy supplies commercial/implementation context; record any deliberate supersession rather than silently blending contradictions.
