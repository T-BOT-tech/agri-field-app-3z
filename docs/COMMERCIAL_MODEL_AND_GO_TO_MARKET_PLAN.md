# Agri Field — Commercial Model, Buyer Opportunity & Go-to-Market Plan

**Status:** Working commercial strategy; hypotheses require customer validation  
**Date:** 16 December 2026  
**Product scope:** Agri Field Operations on the reusable Field Operations and Intelligence Platform; Buyer Intelligence and Origin Evidence as a deferred, governed capability  
**Commercial milestone:** Three paying organizational customers

## 1. Commercial thesis

Agri Field should be sold as an implementation-led, subscription-based and intelligence-enhanced field-operations platform. The initial paid value is dependable execution and oversight of distributed field work: organization/project setup, field-agent workflows, farm and plot records, observations, evidence, offline operation, synchronization, review and reporting.

The reusable Field Platform is the long-term product leverage. Agriculture is the first commercial specialization and proof domain. The commercial offer should remain concrete and agricultural in the first sales cycle; platform reuse should reduce delivery cost and create expansion options rather than distract from customer outcomes.

Organizations pay. Field agents use the operational tools. Farmers are beneficiaries and data subjects, not the default payer or required account holder.

## 2. Initial customer segments and buying problems

| Segment | Operational problem to validate | Likely initial buyer / budget owner to identify | Initial offer |
|---|---|---|---|
| Exporters and processors | Supplier/farm visibility, field programme execution, evidence collection, quality and origin information | Managing director, sourcing/procurement lead, operations lead, quality/compliance lead | Paid deployment + supplier/farm portfolio operations |
| Aggregators and contract-farming operators | Distributed supplier coordination, field visits, production monitoring, collection readiness and evidence | Owner/GM, operations or sourcing manager | Paid pilot + organization subscription |
| Agricultural programmes and implementers | Project coverage, agent coordination, auditable monitoring, evidence and donor/program reporting | Programme director, project lead, M&E lead or procurement owner | Project deployment + managed campaign/reporting |
| Cooperatives and unions | Member/farm records, field support, aggregation visibility and buyer-facing evidence | General manager, cooperative leadership or programme sponsor | Organization/project setup; phased subscription |

Coffee, sunflower and horticulture/produce aggregation remain candidate verticals to validate. Do not hard-code one commodity as the only supported model.

## 3. Revenue architecture

Revenue should be layered around delivered organizational value. The following are candidate commercial lines, not approved prices or proof of willingness to pay.

### 3.1 Core revenue — sell first

1. **Paid discovery, deployment and configuration**
   - Workflow discovery, organization/project setup, forms, roles, terminology, onboarding and initial data preparation.
   - Clear scope, deliverables, acceptance criteria, training and handover.
   - Avoid open-ended bespoke development disguised as implementation.

2. **Recurring organization subscription**
   - Continued access to the Agri Field Operations capability and shared platform services.
   - Packaging dimensions to validate: organizations, active projects, field-agent seats, managed portfolio size, evidence/storage needs, reporting and support level.
   - Keep the entitlement model distinct from user authorization and customer data ownership.

3. **Paid pilot / operational campaign**
   - Time-bounded, paid execution for a defined project, geography, cohort, field coverage, forms, evidence requirements and reporting output.
   - Convert successful pilots into repeatable organization subscriptions and additional projects.
   - Free demos may support sales, but do not count as paying-customer validation.

### 3.2 Intelligence and managed services — expand after the core workflow is proven

4. **Farm mapping and profile campaigns**
   - Scoped farm/plot registration, boundary capture, profile completion and evidence collection.
   - Price by agreed campaign scope and delivery effort only after cost and willingness-to-pay validation.
   - Distinguish declared, observed and measured information; do not imply survey-grade boundaries without appropriate evidence.

5. **Managed inspections, monitoring and evidence-quality campaigns**
   - Field execution, supervisor review, exception follow-up, evidence-quality checks and structured reporting.
   - Agri Field can report observations and review status; it must not imply independent certification or official verification unless a qualified external authority actually provides it.

6. **Buyer Intelligence and Origin Evidence**
   - Supplier portfolio preparation, Farm Passport configuration, disclosure workflow, buyer-specific evidence rooms, controlled exports and report services.
   - Potential buyer-funded sourcing, mapping or evidence programmes where a buyer funds a defined supplier-origin campaign.
   - Farm Passport remains a governed read model over canonical records, not a second farm database.

7. **Green-Gold Proxy and configurable intelligence**
   - Configurable, versioned and explainable indicators for portfolio review and operational decision support.
   - Commercial value may come from indicator configuration, portfolio analysis and reporting.
   - A proxy score is not a certification, carbon-stock measurement, carbon-credit assessment or independently verified sustainability claim.

### 3.3 Enterprise and ecosystem revenue — validate selectively

8. **Enterprise integrations and reporting**
   - Scoped integrations, data exchange, API enablement, exports, dashboards and ongoing support.
   - Integrate with existing systems rather than replacing them.
   - Preserve source-system authority and explicit acknowledgement/reconciliation boundaries.

9. **Implementation and distribution partners**
   - Referral, reseller, implementation or delivery agreements with organizations that already reach agricultural customers.
   - Define lead ownership, delivery responsibility, support, data access and commercial terms before treating partner pipeline as revenue.

10. **External Field Execution Services (later)**
    - A trusted external platform may request a scoped field operation and receive a reviewed result through a governed API.
    - Possible pricing bases—per accepted request, completed execution, approved result or enterprise agreement—remain unvalidated.
    - Do not launch a public API marketplace, billing engine or unrestricted white-label suite before a named funded partner pilot.

## 4. Buyer Intelligence opportunity

### 4.1 The problem to validate

Suppliers may repeatedly answer overlapping buyer questionnaires and assemble farm-origin evidence manually. Buyers may need a clearer view of origin information, evidence, freshness, provenance and limitations. Validate this with one Ethiopian coffee supplier and at least one real international buyer before committing to a full build.

### 4.2 Supplier-side experience

- Maintain an organization-controlled supplier/farm portfolio using canonical Agri Field records.
- Review completeness, freshness, provenance and data-quality exceptions.
- Prepare a Farm Passport preview.
- Select the intended buyer, purpose, exact facts/evidence and validity period.
- Approve, monitor, expire or revoke disclosures.
- Track requests, views, exports and audit history.

### 4.3 Buyer-side experience

- Buyer organization workspace and authorized portfolio.
- Farm Passport overview with generalized geography.
- Crop, variety, crop-cycle and production context, with estimates distinguished from actual records.
- Agroforestry/indicator view with method, version, confidence and limitations.
- Evidence room with source and status visible.
- Controlled request workspace for additional information.
- Authorized report export; generated files are derivatives linked to original evidence.

Buyers are external organization users, not field agents. The buyer experience is primarily web-based and must not expand the Release 1 field-agent mobile critical path.

### 4.4 Trust and data boundaries

- Public discovery contains only supplier-approved, non-personal and generalized origin information.
- Buyer-approved disclosure is limited to named buyer, approved records/fields, purpose and time window.
- Personal/contact data, sensitive exact coordinates, private project records, commercial terms and disputes remain restricted unless separately and lawfully authorized.
- Worker enforces authorization server-side. Login, a public link, shared farm identity or field-project membership is not buyer permission.
- Expiry and revocation stop new access; cached views must not silently extend access.
- Preserve original evidence and integrity references; derivatives never replace originals.
- International buyer access does not itself authorize offshore processing or cross-border transfer. Obtain qualified Ethiopian legal advice before production disclosure/processing.

A Farm Passport does not prove EUDR compliance, certification, carbon stocks, land title, committed/exportable supply or complete chain of custody.

## 5. Go-to-market channels

Use a combined route rather than relying on one channel:

1. **Direct organizational sales:** founder-led discovery and sales to exporters, processors, aggregators and contract-farming operators.
2. **Implementation partners:** local organizations and service providers able to deliver onboarding, mapping or field campaigns.
3. **Institutional and funded programmes:** agricultural programmes and implementers with defined project budgets and measurable field operations.
4. **Technology/ecosystem partners:** systems already used by target organizations; pursue scoped integrations and referrals where they shorten adoption.

A channel is validated by qualified access to a budget owner, a funded scope, a signed agreement and successful delivery—not by introductions, expressions of interest or free demonstrations alone.

## 6. First commercial milestone: three paying organizations

The first milestone is three paying organizational customers, not a large user count or a free-demo portfolio.

For each customer, capture:
- Segment, organization and accountable budget owner.
- Problem and current workaround.
- Paid scope, amount, contract period and payment status.
- Number of projects, agents, farms/plots and operational coverage included.
- Deployment effort and support burden.
- Field workflow outcomes and evidence quality.
- Renewal/expansion intent and actual recurring use.
- Data-sharing and disclosure permissions, where relevant.

Suggested progression:
- **Customer 1:** prove one paid agricultural field-operations deployment end to end.
- **Customer 2:** repeat the deployment with a different organization and quantify what configuration can be reused.
- **Customer 3:** validate a second operating model or commodity without forking the shared field foundation.

These are sequencing hypotheses, not assumed commitments. Select customers based on a real operational problem, accessible budget owner, delivery feasibility and permission to learn from the pilot.

## 7. Commercial packaging principles

- Quote against defined scope, coverage, service level, delivery effort and acceptance criteria.
- Separate one-time implementation/campaign fees from recurring subscription and optional services.
- Define what is included in the subscription: organizations/projects, users or agents, storage/evidence, support, reporting and integrations.
- Avoid charging twice for the same underlying capability through opaque add-ons.
- Keep customer-specific configuration bounded and versioned; use a domain extension only when the business lifecycle genuinely differs.
- Keep implementation, data migration, managed fieldwork, integrations and buyer-report services separately describable.
- Do not treat illustrative historical price points (including USD 3k / 8k / 20k examples) as approved prices. Validate willingness to pay and delivery economics with actual buyers.

## 8. Metrics that prove commercial traction

### Acquisition and conversion
- Qualified target organizations and budget-owner conversations.
- Discovery-to-paid-pilot conversion.
- Paid pilot-to-recurring subscription conversion.
- Sales cycle and procurement blockers.
- Partner-sourced qualified opportunities.

### Delivery economics
- Time and cost to configure and onboard an organization.
- Cost per farm/profile or field campaign delivered.
- Field-agent activation and successful assignment completion.
- Support hours and exception/rework rate.
- Gross margin by deployment, subscription and managed service.

### Product value and retention
- Active organizations and projects.
- Repeat field operations and agent activity.
- Offline capture, successful sync and evidence acceptance rates.
- Time saved in reporting and buyer questionnaire preparation, measured with customers.
- Subscription renewal, expansion and customer concentration.

### Buyer Intelligence validation
- Supplier willingness to prepare and maintain portfolios.
- Buyer requests for evidence and repeat use of shared disclosures.
- Time to prepare a buyer response before/after the workflow.
- Disclosure approval, expiry and revocation behavior.
- Paid supplier campaign or buyer-funded programme commitments.

Do not report vanity metrics as revenue proof. Separate pilots, signed contracts, invoices issued and cash received.

## 9. Opportunity sequencing and exclusions

| Horizon | Focus | Decision gate |
|---|---|---|
| Now | Paid Agri Field Operations deployments, organization subscriptions, mapping/profile and managed field campaigns | Three paying organizations; repeatable onboarding and reliable field workflow |
| Next | Supplier portfolio workspace, Buyer Intelligence/Farm Passport, Green-Gold configuration and buyer-specific reporting | Real supplier + real buyer validation, budget owner, legal/data governance and authorization tests |
| Later | Enterprise integrations, partner delivery and external Field Execution Services | Named partner, funded use case, support/liability model and scoped API pilot |
| Deferred | Marketplace transactions, payment/settlement, agricultural finance and financial-service revenue | Independent customer demand, licensed partners, legal review and proven transaction economics |

Explicit exclusions:
- Do not charge farmers for basic profile creation or require farmer accounts by default.
- Do not sell identifiable farmer data or use data for secondary purposes without a lawful, explicit basis.
- Do not promise carbon credits, certification, regulatory compliance or complete traceability from a proxy or Farm Passport.
- Do not build payment infrastructure, financial products or a marketplace ahead of validated demand and qualified partners.
- Do not sign restrictive exclusivity that blocks the wider ecosystem.
- Do not add speculative features solely to improve acquisition appeal. Build a durable independent business and retain strategic optionality.

## 10. Platform leverage and strategic optionality

| Platform asset | Immediate customer value | Longer-term leverage |
|---|---|---|
| Shared field operations, assignments and forms | Repeatable deployment and agent coordination | Reuse in other field-intensive sectors |
| Offline capture, persistence and sync | Reliable work in low-connectivity environments | Reusable execution capability for partners |
| Farm/plot and geospatial records | Supplier coverage and origin context | Multi-commodity and spatial intelligence |
| Evidence provenance and review | Better reporting and buyer confidence | Governed evidence exchange and institutional workflows |
| Buyer disclosure and Farm Passport | Reduced repeated evidence preparation | Supplier/buyer network and buyer-funded programmes |
| Configurable Green-Gold and indicators | Explainable portfolio views | Versioned intelligence services |
| Organization/project authorization | Multi-tenant customer deployments | Enterprise and ecosystem integrations |
| Versioned configuration and country packs | Faster customer and country setup | Repeatable regional expansion |
| APIs, exportability and adapters | Integration with existing customer systems | External execution and platform licensing options |

Build for independence and interoperability. Keep the architecture modular and portable, protect farmer rights and consent, maintain clear IP and dependency records, and keep marketplace/payment capabilities separable. Acquisition, investment, licensing or strategic partnership remain options—not the product roadmap.

## 11. Validation backlog and decision gates

1. Interview exporters, processors, aggregators and programme implementers; identify the actual budget owner and current spending/workaround.
2. Secure a paid operational pilot with a clearly bounded scope and acceptance criteria.
3. Validate the path to three paying organizations and measure repeatable onboarding economics.
4. Interview one Ethiopian coffee supplier and one real international buyer about the exact origin/evidence workflow and willingness to pay.
5. Test whether supplier organizations, buyers or funded sourcing programmes own the Buyer Intelligence budget.
6. Confirm which Farm Passport facts and evidence can lawfully be disclosed, for what purpose, to whom and where processed.
7. Verify repository domain/API/schema/evidence ownership before implementation tickets are created.
8. Validate Green-Gold Proxy inputs, versioning, explainability and customer value; do not imply certification.
9. Obtain qualified Ethiopian legal advice on personal/field data, cross-border disclosure, processors, backups and buyer access.
10. Reassess pricing only after real quotes, delivery costs, procurement feedback and payment evidence.

**Decision rule:** invest next in the commercial workflow that has a named customer, budget owner, bounded use case and evidence of willingness to pay. Keep broader platform capabilities designed for reuse, but defer their implementation until a real deployment or partner requires them.
