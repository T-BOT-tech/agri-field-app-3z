# Agri Field — Buyer Intelligence and Origin Evidence

**Status:** Proposed capability specification; deferred from Release 1  
**Date:** 16 December 2026  
**Source alignment:** Buyer Intelligence & Origin Evidence Architecture Integration Addendum v0.2

## 1. Purpose

Provide agricultural suppliers with a controlled way to prepare, review and disclose useful farm-origin information and supporting evidence to approved international buyers. The capability should reduce repeated supplier questionnaires and make source, freshness, status and limitations visible.

This is a sourcing and due-diligence support capability. It is not a certification service, legal-compliance determination, carbon accounting product, or proof of complete chain of custody.

## 2. Product boundary

Buyer Intelligence and Origin Evidence is a presentation, disclosure and workflow capability composed over existing authoritative domains. **Farm Passport is a governed buyer-facing read model, not a second farm database or a new authority for farm identity, production, evidence or certification.**

Canonical ownership remains with:
- Person identity: selected identity provider authenticates; Agri Field Worker maps (issuer, subject) to the internal user.
- Organization, project, roles and permissions: Agri Field business records and Worker authorization.
- Farmer and farmer relationships: farmer/person domain.
- Farm, plot and boundary: farm/plot domain.
- Observations, surveys and field activities: Field Operations domain.
- Original evidence and integrity metadata: Evidence domain and governed object storage.
- Calculated indicators: versioned Intelligence/Indicator capability.
- Harvest, collection, weighing, grading, processing and batches: future production/supply and traceability authorities, only when implemented and validated.

Do not infer legal land ownership from farmer-to-farm association. Do not turn a buyer relationship into field-project membership.

## 3. Actors and journeys

### Supplier organization
1. Selects farms and approved records for a portfolio.
2. Reviews completeness, provenance, freshness and data-quality exceptions.
3. Selects the intended buyer, purpose, fields/evidence and validity period.
4. Approves a disclosure within its authority.
5. Monitors requests, views, exports, expiry and revocation.

### Buyer organization
1. Receives an authorized portfolio or disclosure link.
2. Reviews the Farm Passport and evidence with provenance and limitations.
3. Requests additional information through a controlled workspace.
4. Downloads an authorized report or evidence derivative.
5. Does not gain access to unrelated organization/project records.

Buyers need not be field agents and must not use the agent mobile workflow as their access path. The buyer experience is primarily web-based; mobile remains focused on field capture and execution.

## 4. Farm Passport information

A Passport may compose approved information about:
- Farm identity/reference and origin locality/country.
- Generalized location, elevation and approved map/boundary representation.
- Declared farm area, with declared versus measured status explicit.
- Plots, commodity, variety, crop cycle and processing context.
- Production estimates and actual records, clearly distinguished.
- Agroforestry, shade trees, intercrops and field observations.
- Approved photos, documents and other evidence.
- Configurable indicators, methods, versions, confidence and limitations.
- Later links to harvest, collection, quality, processing and batch/lot records when those canonical capabilities exist.

Each buyer-visible fact must retain:
- Value and unit; subject (farm, plot, crop cycle, observation or batch).
- Source record and responsible organization.
- Recorded, observed and last-updated timestamps.
- Evidence references and integrity metadata.
- Status: declared, observed, calculated, independently verified, externally certified, disputed or superseded.
- Method/version for calculated values; confidence/data-quality and known limitations.
- Visibility class, authorization scope, purpose, approval, expiry and audit reference.

Do not display a value without its status and meaning. Estimated yield is not actual weighed production. Observed shade trees are not measured carbon stocks.

## 5. Disclosure and authorization

Use three visibility classes:
1. **Public discovery:** supplier-approved non-personal general information and generalized geography only.
2. **Approved buyer disclosure:** explicitly selected facts/evidence for a named buyer, purpose and time window.
3. **Restricted:** farmer contact/personal data, sensitive precise coordinates, private project records, internal notes, contracts/prices and disputes unless separate lawful, explicit authorization permits a defined disclosure.

The Worker must enforce authorization server-side using buyer organization, supplier authorization, farm/record scope, permitted purpose, disclosed fields, validity and revocation state. Authentication, a shared farm identity, a public URL or membership in another organization is not authorization.

Revocation blocks new server access immediately. Cached/offline buyer views must not silently extend an expired or revoked grant. Audit disclosure request, approval, actor, purpose, scope, viewed/exported records, timestamps, expiry and revocation.

## 6. Data residency and evidence

An international buyer does not automatically authorize offshore processing or transfer. Classify every disclosed field and evidence object by jurisdiction, personal-data status, sensitivity, purpose, storage/processing location, retention and transfer basis. The assessment must include Worker execution, D1, R2/object storage, logs, backups, analytics, email, exports, support access, keys and subprocessors.

Preserve original evidence and its integrity reference. Watermarked, resized, redacted or compiled buyer files are derivatives linked to originals; they must not replace or mutate originals.

Obtain qualified Ethiopian legal advice before production cross-border processing or disclosure of regulated personal/field data. This specification is not legal approval.

## 7. Indicator and compliance guardrails

Green-Gold or other farm indicators must be configurable, versioned and explainable, with source inputs, method, limitations and review status. Do not present a proxy score as a certification, scientific carbon measurement, carbon-credit eligibility result or independently verified sustainability claim.

A Farm Passport alone does not prove EUDR compliance, deforestation-free status, certification, legal land title, carbon stocks, carbon-credit eligibility, committed/exportable supply or complete chain of custody. External authorities retain authority over their official records and determinations.

## 8. Screens and product surfaces

Supplier web workspace:
- Portfolio overview and data-quality workspace.
- Farm Passport preview.
- Disclosure selection and approval console.
- Buyer request inbox and disclosure audit history.

Buyer web workspace:
- Authorized portfolio.
- Farm Passport overview, geography and crop/production profile.
- Agroforestry/indicator view and evidence room.
- Request workspace and controlled report export.

These are proposed screens, not implemented screens. Do not add them to the Release 1 field-agent mobile critical path.

## 9. Commercial hypothesis

Organization-paid candidate revenue:
- Supplier portfolio setup and configuration.
- Organization subscription add-on.
- Managed farm-profile, evidence and data-quality campaigns.
- Buyer-specific disclosure/report services.
- Enterprise integrations and support.
- Potential buyer-funded sourcing programmes, subject to validation.

Do not charge farmers for profile creation or sell identifiable farmer data. Pricing, budget owner and willingness to pay require validation with Ethiopian exporters/processors/aggregators and at least one real international buyer. Do not use illustrative prior pricing as approved pricing.

## 10. Delivery sequence and acceptance

**Gate BI-0 — Data foundation:** stable farm/plot identity, structured origin fields, evidence metadata, provenance status and versioned indicators.

**Gate BI-1 — Supplier disclosure:** supplier can select records and fields, set buyer/purpose/expiry, approve and revoke; Worker negative tests prove isolation.

**Gate BI-2 — Buyer read experience:** buyer sees only authorized Farm Passport facts and evidence, with source/status/freshness/limitations; export is a derivative linked to originals.

**Gate BI-3 — Supply-chain linkage:** connect harvest, collection, weighing, grading, processing, handover and batch/lot only after those canonical capabilities and their operating records are implemented and validated.

Acceptance requires tests for cross-organization isolation, exact-field scope, purpose restriction, expiry, revocation, stale cache behavior, audit completeness, original-evidence integrity and export derivative lineage.

## 11. Explicit deferrals

- No dependency for Release 1 field operations.
- No second farm/person/evidence database.
- No buyer access derived from agent project membership or identity-provider organization claims.
- No farmer-facing payment or mandatory farmer account.
- No public precise farm coordinates or personal contact data by default.
- No regulatory/certification/carbon/chain-of-custody guarantee.
- No new backend, hosting rewrite or cross-border transfer assumption.
- No implementation status claim until repository code, tests, CI and runtime evidence exist.

## 12. Validation backlog

1. Interview Ethiopian coffee exporters/processors and identify the budget owner.
2. Validate the buyer's actual sourcing/due-diligence workflow with at least one international buyer.
3. Confirm the supplier's authority to disclose each field/evidence class.
4. Obtain Ethiopian legal advice on field/farmer/plot data, cross-border disclosure, processors, backups and buyer access.
5. Verify current Logto/Worker buyer-account onboarding and authorization design before implementation.
6. Map the actual repository domains, schemas, evidence storage and API boundaries before creating implementation tickets.


## 13. Commercial alignment

The detailed organization-paid packaging, supplier and buyer value propositions, buyer-funded sourcing programme hypothesis, channel strategy, three-paying-customer milestone and validation metrics are maintained in [Commercial Model, Buyer Opportunity & Go-to-Market Plan](./COMMERCIAL_MODEL_AND_GO_TO_MARKET_PLAN.md). Buyer Intelligence pricing and budget ownership remain hypotheses until validated with an Ethiopian supplier and a real international buyer. This specification does not authorize charging farmers for profile creation or selling identifiable farmer data.
