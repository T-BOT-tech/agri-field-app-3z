# Agri Field — Master Product, Capability & Repository Implementation Plan

**Status:** Consolidated planning authority; implementation status must be refreshed from repository evidence  
**Version:** 1.0  
**Strategy baseline:** 4–5 December 2026  
**Engineering baseline:** PR #24 and PR #25 as of 5 December 2026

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
- Initial market focus is Ethiopia, followed by selected African markets when customer evidence and country readiness justify expansion.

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
| P5 — Country expansion | Country packs, localization, units, data requirements, integrations and operational readiness | Ethiopia first; expand only with demand and compliance evidence |
| P6 — Agricultural intelligence | Quality indicators, crop monitoring, advisory, model-assisted insights with human review | Depends on reliable, governed field data |
| P7 — Integrations and ecosystem | Versioned APIs, webhooks, external system adapters and partner capabilities | Only with clear domain ownership and customer use cases |
| P8 — Buyer Intelligence and Origin Evidence | Supplier-controlled Farm Passport, provenance-backed buyer disclosures, evidence room and controlled reports | Deferred; depends on stable farm/plot/evidence records, disclosure authorization, legal/residency review and validated buyer demand |

Avoid premature full logistics, inventory/accounting, continuous GPS tracking, complex role matrices, multi-industry dashboards, elaborate billing and generalized analytics.

### P8 — Buyer Intelligence and Origin Evidence (proposed; deferred)

Add a supplier-controlled capability that composes authorized farm, plot, field-observation, evidence and versioned-indicator records into a buyer-facing Farm Passport. The Passport is a governed read model, not a new canonical farm database or evidence authority.

- Supplier organizations select and approve farms, fields, evidence, buyer, purpose and disclosure validity.
- Buyer organizations receive only the approved scope through a web experience; buyer membership does not imply field-project access.
- The Worker enforces buyer authorization, purpose, exact record/field scope, expiry, revocation and audit server-side.
- Every buyer-visible fact carries source, responsible organization, timestamps, status, method/version where applicable, evidence references and limitations.
- Public discovery, buyer-approved disclosure and restricted information remain separate visibility classes.
- Original evidence and integrity references are preserved; reports/watermarks/redactions are derivatives linked to originals.
- Data residency and cross-border disclosure are policy gates covering the full processing chain, not UI settings.
- Do not claim EUDR compliance, certification, carbon stocks, carbon-credit eligibility, land title, exportable supply or complete chain-of-custody from a Farm Passport alone.
- Keep the supplier disclosure console and buyer portal out of the Release 1 field-agent mobile critical path.

**Dependency and exit gate:** do not implement external buyer access until farm/plot identity, evidence provenance, disclosure authorization, expiry/revocation, audit, legal/data-flow review and buyer workflow validation pass. See [Buyer Intelligence and Origin Evidence specification](./BUYER_INTELLIGENCE_AND_ORIGIN_EVIDENCE_SPECIFICATION.md).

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
- [Buyer Intelligence and Origin Evidence specification](./BUYER_INTELLIGENCE_AND_ORIGIN_EVIDENCE_SPECIFICATION.md) defines a proposed deferred capability; it does not change Horizon 1 or Release 1 acceptance gates.
- Update implementation status only after inspecting the current branch, tests, CI, runtime evidence and release records. Include commit SHA and date for every material status change.
- Review this plan after each integrated milestone, not after every small commit.

## 12. Current evidence snapshot — refreshed 5 December 2026

This is a dated checkpoint, not a permanent claim. Refresh it before using it for a release decision. The previous 29a0d889 / f347373 checkpoint has been superseded by the exact heads and validation below.

### PR #24 — backend, migrations and consolidated strategy

- PR #24 remains open and draft, based on `main`; branch `fix/p0-01-d1-migration-harness-20261201`; current head `654ecdd75910fd0f0518a5d5357dbb216abb6e0d`.
- GitHub Actions at this exact head: Worker CI #420, Mobile CI #506 and Web CI #410 all completed successfully.
- Worker CI passed the SQLite migration compatibility step, Wrangler local D1 migration flow, isolated D1 runtime integrity checks and Worker tests. Worker test suite: 191/191 passed.
- Mobile CI and Web typecheck/build also passed at this head.
- The master plan is in this PR branch and cross-linked from the detailed mobile roadmap and architecture decision register. It has not been merged to `main`.

### PR #25 — mapping lifecycle and GPS reliability

- PR #25 remains open and draft, stacked on PR #24; branch `fix/p0-map-draft-lifecycle-20261205`; current head `b07305ef2a700d1e8dbb71fcd82b96da0a7f6d46`.
- Mobile CI #47557180620 passed at this exact head: 16 test files, 107/107 tests.
- The latest mapping change prevents a delayed retry from writing an older failed snapshot after a newer autosave has succeeded or replaced the failure.
- Cloudflare Workers Build `87215104-2e04-45e6-a41c-21bec500be14` completed successfully: Worker tests 191/191 and Wrangler `deploy --dry-run` completed. The non-production trigger excludes `main`; no Worker deployment occurred.
- PR #25 is 22 commits ahead and 3 commits behind its PR #24 base. It has not been rebased, retargeted or merged. Keep the stacked dependency intact until a safe synchronization method is available.
- Mapping route/GPS lifecycle guards, restore-failure protection, serialized draft persistence, save handoff protection and explicit retry are implemented in the branch. The exact retry-race correction has CI coverage through the full mobile suite, but no dedicated component-level retry interaction test exists yet.

### Release and runtime evidence

- The EAS project ID is configured in `mobile/app.json`; `mobile/eas.json` defines internal APK profiles for `demo` and `preview`.
- The latest available EAS Android APKs belong to earlier commits using the previous `react-native-maps` implementation. No EAS build for the current MapLibre branch has been started.
- No EAS workflow runs are currently listed. Build cost/quota availability has not been established; do not start a potentially billable build without explicit approval.
- Native Android MapLibre rendering, startup/navigation on the current native dependency set, GPS/manual mapping on a physical Android device, and the complete offline field workflow remain unverified.
- The current map style is a temporary development style. Production map style/tile provider, attribution, licensing and offline basemap availability remain unresolved.
- The repository currently has two open PRs (#24 and #25) and numerous historical P0 branches. No historical branch was deleted; no PR was closed. `main` remains at `817d9773f8858caec22b5bf849408f1af8853022` and was not modified.

### Safety boundary

- No production D1 access or migration, production deployment, Cloudflare build-trigger/configuration change, paid EAS build, PR merge/closure, or branch deletion was performed.
- A local/isolated D1 harness is not production D1 validation. A Wrangler dry-run is not a deployment. Passing unit tests do not prove native Android behavior.

## 13. Definition of success

The first product is successful when an agricultural organization can repeatedly onboard a field team, assign work, collect accurate farmer/farm/plot and activity data offline, preserve trustworthy evidence, synchronize and reconcile safely, supervise quality and use the resulting information to make operational decisions—with clear data governance and no false claims of completion or verification.

The platform expansion is successful only after that first operating model is repeatable and the shared foundation can support additional sectors without erasing domain boundaries.
