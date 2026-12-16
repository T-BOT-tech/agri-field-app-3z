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

## 12. Customer problem, deliverable and revenue validation blueprint

This section converts the commercial thesis into testable offers. It is a validation and delivery contract, not a claim that demand, pricing or the listed capabilities have already been proven.

### 12.1 Evidence labels

Use these labels in sales notes, pilot reports and product decisions:

- **Observed sector/system fact:** supported by a named public source or directly inspected system.
- **Repository fact:** verified in the current code/schema at a stated commit or branch.
- **Customer-reported:** stated by a named customer role; record date, organization type and exact workflow.
- **Measured pilot result:** observed during a scoped delivery with method, sample and limitations.
- **Hypothesis:** plausible problem, buyer, benefit, price basis or channel not yet validated.
- **Decision:** explicitly adopted product or commercial choice.

Never convert a policy requirement, public-sector programme, letter of interest, interview opinion, demo usage or free pilot into evidence of willingness to pay. Record separately: problem confirmation, budget ownership, procurement route, signed commitment, invoice, cash received, acceptance and repeat purchase.

### 12.2 Evidence-led market position: complement, do not duplicate

Public Ethiopian coffee-sector material describes ongoing national work on digital traceability, geospatial farm/plot information, data quality, interoperability and sustainable data management. ECTA's Coffee Marketing Information Management System (CMIMS) and the ECTMS public portal also describe official coffee marketing, warehouse, export and traceability workflows. This is a strong reason to map the existing system landscape before proposing another registry or compliance portal.

Commercial implication: Agri Field should initially sell the operational work that organizations still need to commission, execute, verify and maintain around their own supplier networks—field campaigns, offline capture, profile/plot data readiness, evidence review, exception resolution and customer-specific reporting—then exchange authorized data with official or customer systems where technically and legally supported. Do not claim that these activities replace CMIMS, ECTMS, MIMS+, NRLAIS or any government authority. The exact deployed interfaces, authoritative fields, operating coverage and integration permissions must be confirmed with the relevant system owners.

Sources to re-check during each implementation:
- European Union Delegation to Ethiopia, “From Beans to Cups: Strengthening Coffee Value Chains for Ethiopian and EU Markets” (28 October 2026): https://www.eeas.europa.eu/delegations/ethiopia_en
- Agricultural Transformation Institute (ATI), coffee traceability stakeholder consultation (13 June 2026): https://www.ati.gov.et/
- Ethiopian Coffee and Tea Authority, CMIMS materials and user guidance: https://cmims.ecta.gov.et/
- ECTMS public portal: https://ectms.ecta.gov.et/
- UNIDO, Ethiopia Coffee Value Chain Analysis (2025): https://www.unido.org/

These links are discovery references, not a substitute for system-owner confirmation. Before quoting a specific programme, system capability or regulatory deadline, verify the current official page and date. EUDR-related information support must not be marketed as legal compliance, certification or a substitute for an operator's due diligence.

### 12.3 Offers expressed as customer problems and accepted outputs

| Offer to validate | Customer problem to establish | Tangible deliverable | Minimum acceptance evidence | Current repository position |
|---|---|---|---|---|
| Farm & Plot Data Readiness | Supplier/farm/plot records are incomplete, inconsistent, duplicated, stale or difficult to use in an existing workflow | Agreed cohort register; farm/plot records; mapped geometry with source/accuracy status; geotagged evidence; missing-data and exception register; reviewed export | Agreed coverage denominator; required-field completeness; duplicate review disposition; geometry/evidence checks; customer sign-off on exceptions and export | Farmers/plots and geospatial operations exist in the Worker/schema; evidence API exists. A complete managed campaign, quality acceptance workflow and buyer-ready export are not established by those primitives alone. |
| Managed Field Operations | Distributed field visits and programme activities are difficult to assign, monitor, evidence and review | Configured campaign; assignment and completion register; visit/survey records; evidence package; unresolved exceptions; supervisor-reviewed report | Assignment completion rules; required evidence; sync/restart checks; supervisor decisions; exception closure or explicit carry-forward; accepted report | Project-scoped operational and evidence APIs exist. End-to-end reliability and the complete commercial service must be verified in pilot. |
| Origin Evidence Preparation | Supplier repeatedly assembles farm-origin facts and evidence for customers | Supplier-approved portfolio; provenance/completeness report; selected evidence package; field-level disclosure manifest | Supplier approval; every fact has source/status/date; every attachment has lineage; restricted fields excluded; recipient/purpose/expiry recorded | Evidence metadata/review foundation exists, but buyer-to-supplier relationship, disclosure grant and buyer authorization workflow are not evidenced in the current schema inspection. |
| Buyer Sourcing Intelligence | Buyer needs comparable, permissioned origin information to shortlist suppliers or request clarifications | Scoped portfolio view; origin map; comparison; evidence gaps/freshness report; request/response history; authorized export | Buyer organization and purpose authorized; same definitions/periods used for comparison; unknowns visible; export matches disclosure scope; access expiry/revocation tested | No complete external buyer workspace or disclosure authorization model was found in the inspected schema/API. Deferred; do not expose project APIs as a shortcut. |
| Production & Supply Intelligence | Sourcing teams cannot reconcile field production information with actual collection, grading, processing and available lots | Period-specific harvest/collection/weight/grade/processing records; reconciled lot relationships; discrepancy and availability report | Source and time period recorded; actual vs estimate separated; unit conversions controlled; lot/quantity reconciliation signed off by responsible operator | Existing survey fields include estimated yield and actual harvest, but this is not a complete collection/warehouse/grade/lot or exportable-supply ledger. Build only after a named customer validates the workflow. |
| Programme Results & Field Verification | Implementers need evidence that contracted field activities occurred and exceptions were followed up | Georeferenced activity register; reviewed observations; evidence index; coverage and exception report; outcome measures only where a valid method exists | Sampling/coverage method; location/time provenance; supervisor review; limitations; distinction between activity evidence and outcome evidence | Assignments, surveys and evidence provide a starting foundation; programme-specific indicators, sampling and M&E acceptance must be configured and validated per contract. |

A customer may buy a managed result without buying a new software subscription. Conversely, a subscription is justified only when the organization repeatedly uses the operational capability and receives continuing value. Quote each line as a defined deliverable/service; do not disguise fieldwork or data preparation as a generic SaaS fee.

### 12.4 Pilot contract: define acceptance before fieldwork

Every paid pilot must have a short statement of work with:

1. **Sponsor and payer:** named organization, accountable budget owner, procurement contact and authorized signatory.
2. **Problem baseline:** current workflow, tools, staff effort, time, error/rework, reporting delay and current expenditure where measurable.
3. **Cohort and scope:** geography, commodity, supplier/farm cohort, projects, agents, visit types, period and exclusions.
4. **Data rights and safeguards:** controller/processor roles to be assessed, purpose, lawful basis, notices/consent where required, permitted fields, retention, disclosure, hosting/transfer review and incident route.
5. **Delivery method:** onboarding, field protocol, quality checks, supervisor review, exception handling and customer responsibilities.
6. **Acceptance schedule:** denominators, mandatory fields, evidence requirements, geometry tolerance/source, duplicate handling, review states, export format and sign-off owner.
7. **Commercial terms:** fixed or milestone-based fee, payment dates, taxes/expenses, change control and what is explicitly out of scope.
8. **Measurement:** baseline and post-pilot time/cost/quality measures; distinguish observed data from estimates and customer-reported outcomes.
9. **Closeout:** accepted outputs, rejected/exception records, handover, deletion/retention actions, lessons, renewal decision and permission for any case study.

Do not charge solely per “accepted farm” until both parties define what counts as a farm, how duplicates/absent farmers/disputed boundaries are treated, who bears field revisit cost and whether acceptance is within Agri Field's control. Prefer a bounded campaign fee plus clearly defined milestones until unit economics are measured.

### 12.5 Revenue and delivery economics

For every pilot, calculate separately:

- Revenue contracted, invoiced and cash received.
- Field-agent days and travel/per diem.
- Supervisor, onboarding, configuration and customer-support hours.
- Mapping, data cleaning, duplicate resolution and re-visit effort.
- Device/connectivity and evidence storage/transfer costs.
- Integration, reporting and export effort.
- Rework, rejected records, exceptions and customer-caused delay.
- Gross contribution and gross margin by offer; recurring revenue and renewal are separate measures.

A pilot is commercially promising only if the customer accepts the defined output, payment is received according to terms, delivery economics are understood, and the customer has a credible repeat requirement. A technically successful but loss-making pilot is learning, not yet a scalable business.

### 12.6 Customer discovery sequence and pass/fail gates

Run discovery against actual named organizations; record evidence rather than filling this table with assumed answers.

| Test | Required question/evidence | Pass condition | If it fails |
|---|---|---|---|
| Problem | Show the current register, field process, report or workaround (with permission). What fails and how often? | A recurring, costly or consequential problem is evidenced | Do not build the proposed workflow; test another problem |
| User and buyer | Who performs the work, who owns the result, who approves purchase and who pays? | Roles and decision path are named | Do not infer the field user is the buyer |
| Existing alternatives | Which national system, ERP, spreadsheet, service provider or internal team is used? What remains unresolved? | A specific complementary gap is identified | Integrate, partner or stop; do not duplicate |
| Budget | Which budget line can pay, who controls it, and what procurement steps apply? | Budget owner confirms a feasible paid route | Treat interest as unqualified |
| Deliverable | What output will the customer accept, in what format and by what date? | Measurable acceptance criteria signed before work | Do not start an open-ended pilot |
| Payment | Will the customer sign and pay for the scoped pilot? | Contract/PO and payment evidence | No willingness-to-pay claim |
| Delivery | Can the team meet acceptance with reliable field, sync, evidence and review workflows? | Accepted delivery with measured cost and exceptions | Fix reliability/process before scaling |
| Repeatability | Will the same customer renew or another organization buy the same bounded offer? | Repeat paid use without a bespoke fork | Reassess segment, packaging and platform leverage |

Recommended initial discovery targets are one Ethiopian coffee exporter/processor or aggregator with a real supplier portfolio, one field programme/implementer with a funded monitoring scope, and—only for the deferred buyer offer—one supplier plus one actual international buyer. These are target profiles, not claims that such customers have agreed to participate.

### 12.7 Product capability gates and implementation boundaries

Before converting an offer into implementation tickets, map each required workflow to an authoritative domain, API, schema, UI, offline behavior, authorization rule, evidence lineage and test. The current repository inspection found:

- Worker operational resources for farmers, plots and surveys are project-scoped and require project access.
- Evidence API supports evidence metadata and project-scoped read/write/review operations.
- Existing schema includes organizations, projects, memberships, farmers, plots and surveys.
- The inspected schema/API did not establish an external buyer organization relationship, supplier approval, field-level disclosure grant, purpose/expiry/revocation model, buyer request workflow or production/lot reconciliation domain.
- The web plots view contains EUDR risk labels (PASS, WARNING, FAIL, UNKNOWN) presented as compliance-oriented statuses. These must not be interpreted or marketed as an official EUDR determination. Product wording and logic require a separately reviewed correction before external commercial use.
- The farmers web page was observed to use mock data in the inspected version; do not sell it as a production-ready farmer portfolio until the data path is verified.

Repository references for review:
- Worker operational API: https://github.com/T-BOT-tech/agri-field-app-3z/blob/main/worker/operational-api.js
- Worker evidence API: https://github.com/T-BOT-tech/agri-field-app-3z/blob/main/worker/evidence-api.js
- Worker schema: https://github.com/T-BOT-tech/agri-field-app-3z/blob/main/worker/schema.sql
- Web plots view: https://github.com/T-BOT-tech/agri-field-app-3z/blob/main/web/src/app/plots/page.tsx
- Web farmers view: https://github.com/T-BOT-tech/agri-field-app-3z/blob/main/web/src/app/farmers/page.tsx

These are point-in-time observations from the inspected repository version, not proof of current production behavior. Re-fetch the target branch and inspect tests before implementation. No buyer API, disclosure schema, supply ledger or new sector module is authorized by this commercial blueprint.

### 12.8 First revenue focus and platform leverage

Prioritize offers in this order, subject to customer evidence:

1. **Paid field operations and data-readiness campaign:** strongest fit with the current farmer/plot, assignment, survey, evidence and offline foundation. Sell a bounded operational result, not a speculative intelligence dashboard.
2. **Recurring organization operations:** offer only after the customer repeats assignments, field capture, review and reporting.
3. **Supplier origin-evidence preparation:** begin as a managed, supplier-controlled service using existing records and a manually reviewed disclosure pack; automate only after a real supplier/buyer workflow and legal basis are validated.
4. **Buyer workspace and sourcing intelligence:** implement only after named supplier and buyer validate the exact task, permission scope, budget owner and repeat use.
5. **Production/supply reconciliation:** wait for a customer that controls or can lawfully access collection, grading, processing and lot records.
6. **Horizontal Field Platform reuse:** validate a second commodity by configuration first; pursue a non-agricultural specialization only with a funded sponsor and distinct domain requirements.

The leverage is not “one generic app for every industry.” It is reuse of proven execution capabilities—organization authorization, assignments, versioned forms, offline capture/sync, evidence, review, audit and result delivery—while keeping farm, plot, crop, inspection, asset and other sector entities separate. Reuse is proven only when a second deployment succeeds with lower configuration/delivery effort and without leaking one domain's rules into another.

### 12.9 Commercial status register

At the date of this revision, the following remain **unvalidated** unless supported by separately recorded customer evidence: willingness to pay for each offer; exact budget owner; acceptable price and pricing unit; demand for buyer-funded evidence campaigns; buyer repeat use; integration availability/permissions for national systems; cost per accepted record; gross margin; renewal and cross-sector reuse. Public programmes and sector needs establish context, not Agri Field customer demand.

**Next decision:** select one named target organization and one bounded field/data-readiness problem; obtain the current workflow and budget owner; draft the pilot acceptance schedule and cost model; seek a paid commitment before expanding implementation scope.


## 13. Market and opportunity intelligence operating model

This section governs how external market evidence is collected and translated into decisions. It supplements, and does not narrow or replace, the product vision, reusable platform architecture or agriculture-first commercial strategy.

### 13.1 Strategic independence

Agri Field is not dependent on any single commodity, customer, tender, donor, government programme, country or technology partner. Sunflower, coffee and horticulture are examples of agricultural operating contexts. A procurement notice is a signal about a funded problem, not a product definition or a guaranteed revenue source.

The long-term direction remains a reusable Field Operations and Intelligence Platform with agriculture as its first commercial specialization. Opportunity selection must preserve this direction and avoid creating a customer-specific product fork.

### 13.2 Desk-research-first method

Use independent desk research as the default first step. Do not make customer interviews a prerequisite for market mapping, problem analysis, competitor/system mapping, opportunity discovery or product hypotheses.

Research sources should include:
- Official procurement portals, EOIs, RFPs, contract awards and procurement plans.
- Government strategies, implementation dashboards, public digital systems and data standards.
- Development-bank, UN, donor and implementing-partner project documents.
- Corporate supplier requirements, sustainability programmes and operational disclosures.
- Industry associations, research institutions, value-chain studies and credible sector reports.
- Existing software, service providers, public infrastructure and competing approaches.
- Public evidence of actual spending, repeated procurement, contract awards, renewals and programme implementation.

For each material claim, record the source, publication date, geography, buyer/problem, evidence type, confidence and limitations. Prefer primary sources. Aggregator notices may help discovery but must be checked against the issuing buyer's official source before any bid or deadline decision.

Interviews, buyer conversations and field observation are optional later validation tools. Use them when they materially resolve a question desk research cannot answer, such as who controls a budget, what acceptance means in a specific organization, or whether a particular buyer will pay. Do not invent customer confirmation where it does not exist.

### 13.3 Evidence hierarchy and commercial proof

Classify evidence separately:
1. **Policy or strategy signal:** a government or institution identifies a priority.
2. **Operational problem evidence:** documented fragmentation, process gaps, data-quality issues or field constraints.
3. **Procurement evidence:** a buyer has issued a funded or potentially funded request.
4. **Award/spending evidence:** a contract, grant, purchase order or expenditure is documented.
5. **Customer-specific demand:** a named organization confirms its problem and buying process.
6. **Commitment:** signed agreement, purchase order or equivalent authorized commitment.
7. **Cash and acceptance:** payment received and deliverables accepted.
8. **Repeatability:** repeat purchase, renewal or adoption by another organization with lower delivery effort.

A policy, EOI, tender, meeting, interview, demonstration or letter of interest is not equivalent to cash received. Never promote evidence to a stronger category without new proof.

### 13.4 Opportunity scoring and portfolio balance

Score each opportunity on a 1–5 scale, with a short evidence-based rationale:
- Problem severity and recurrence.
- Evidence that organizations spend money on the problem.
- Reuse of existing platform capabilities.
- Strategic fit with the reusable platform.
- Delivery feasibility and capability/credential fit.
- Data access, legal and governance feasibility.
- Likely delivery economics and repeatability.
- Concentration and dependency risk.

Keep three separate views:
- **Core market:** recurring field operations, evidence, data quality and operational intelligence across agricultural and other field-intensive organizations.
- **Adjacent markets:** environment, natural resources, development programmes, infrastructure, utilities, livestock/fisheries and industrial/supply-chain operations.
- **Opportunity pipeline:** individual procurements, funded pilots, partnerships and customer-specific projects.

Do not rank a market solely by the largest tender value. A smaller repeatable service that strengthens the core platform may be more strategically valuable than a large one-off contract requiring capabilities, credentials or working capital we do not have.

### 13.5 Opportunity register — initial evidence snapshot (16 December 2026)

The following are research observations, not a bid commitment or a claim that Agri Field is eligible, shortlisted or contracted.

| Signal / source | What it evidences | Platform learning | Current treatment |
|---|---|---|---|
| RTI / USDA Food for Progress Ethiopia SunGold digital platform EOI, issued 21 Nov 2026; deadline 20 Dec 2026. Official notice: https://www.rti.org/sites/default/files/documents/2026-11/EOI_Digtal_PlatformS.pdf | A market-sounding request for offline-first farmer/plot identity, production monitoring/forecasting, aggregation/delivery, traceability and interoperability. It expressly is not an RFP and gives no award guarantee. | Demonstrates one buyer's need for coordinated field records and supply visibility. It is a useful requirements case, not a reason to specialize the product in sunflower. | Monitor and learn. Pursue only if legal eligibility, team experience, realistic scope, integration readiness and delivery capacity are evidenced. |
| World Bank PSNP 6 Temsalet Pilot baseline survey, procurement 0002024871; published 14 Dec 2026; EOI deadline 22 Dec 2026. https://wbgeprocure-rfxnow.worldbank.org/rfxnow/public/advertisement/7611/view.html | Survey firm sought for about 5,000 women across Somali, Amhara, Central Ethiopia, Dire Dawa and Afar, using electronic data collection, field logistics, QA, data processing and documented datasets. Shortlisting asks for large-scale rural survey, impact-evaluation, local-language, security and management capability. | Demand extends beyond agriculture to programme monitoring and verified data delivery. The field execution, offline capture, QA and evidence capabilities are reusable. | Strong adjacent-market signal; do not bid alone without demonstrated survey-firm credentials, nationwide deployment capacity and references. Consider qualified consortium/service partners only if the commercial case is sound. |
| Safaricom Ethiopia tree geotagging, registration, monitoring and environmental impact tracking EOI; deadline 27 Nov 2026 (closed). Official notice: https://www.safaricom.et/en/work-with-us/tenders-and-eoi/closed-tenders/d0291eed-69c4-430e-9761-f391c929bd8c | Buyer sought GIS/GPS tree registration, environmental monitoring, digital data management, field verification and evidence; requested specialist personnel, credentials and client references. | Demonstrates a non-agricultural application of location, field capture, evidence, monitoring and reporting. It also shows domain expertise and delivery references matter. | Closed market signal; use to shape a future environment specialization only with ecological/GIS partners and a funded sponsor. |
| Ethiopia Digital Agriculture Roadmap 2025–2032, Ministry of Agriculture. https://www.moa.gov.et/digital-agricultural-roadmap-progress/ | National programme identifies 22 use cases and 32 enabling initiatives across agricultural intelligence, supply chain, finance, pricing/marketing, extension, interoperable datasets and enabling infrastructure. | Agriculture is itself multi-domain. Agri Field must integrate with the national ecosystem and serve operational gaps, not duplicate national registries or claim national platform authority. | Strategic context; map relevant systems and ownership before proposing integrations or new data stores. |
| Ethiopia OpenAgriNet, ATI announcement 3 Feb 2026. https://ati.gov.et/the-ati-in-partnership-with-coss-and-protean-egov-launch-ethiopia-openagrinet/ | National interoperable, consent-based agricultural data-sharing initiative spanning farmers, extension, markets, climate intelligence, financial services and programmes. | Reinforces interoperability, consent and ecosystem collaboration as core design requirements. | Integration/ecosystem context; no assumption of API access, partnership or customer demand. |
| Ethiopia Agri-DataHub, Ministry of Agriculture. https://datahub.moa.gov.et/ | Publicly described hub for integrating agricultural datasets from government agencies and controlled data acquisition/curation. | Existing shared infrastructure should be treated as a potential data exchange/authority, not something Agri Field competes with by default. | Map authority, interfaces, licensing and access conditions; do not infer that interfaces are open or production-ready for our use. |
| JICA Ethiopia digital agriculture and credit PoC, 9 Dec 2026. https://www.jica.go.jp/english/about/dx/publication/2026/1588041_72542.html | A proof of concept connected Fayda ID, ATI Farmer Profile and NRLAIS with farmer consent; JICA reports faster processing and notes data-quality and interoperability challenges. | Trusted identity linkage, provenance, data quality and governed exchange can create value across agriculture and finance. | Strategic evidence only. Finance and lending remain separate regulated services; Agri Field should not become a lender or credit authority. |
| RTI / SunGold digital working-capital lending EOI, deadline 20 Dec 2026. https://www.rti.org/sites/default/files/documents/2026-11/EOI_Digital_Working_Capital_Lending_SunflowerSHFS.pdf | The requested respondent is a legally authorized lending institution with a digital lending platform, credit-risk controls and capital commitment. | Confirms that finance is a separate specialist ecosystem requiring licensing, capital and risk management; operational data may support partners without making Agri Field a financial institution. | Do not pursue as Agri Field's own lending product. Consider only future integrations with qualified licensed partners and explicit data permissions. |

### 13.6 Cross-sector capability map

Treat these as research domains and possible future specializations, not a commitment to launch every vertical.

| Domain | Recurring field-operating problem to investigate | Shared capabilities likely to transfer | Domain-specific requirements that must remain separate |
|---|---|---|---|
| Agriculture and food | Supplier/farm records, visits, crop monitoring, collection, quality and origin evidence | Assignments, offline forms, location, evidence, review, reporting, integration | Farmer/farm/plot/crop/harvest/lot models, agronomy, commodity rules |
| Environment and natural resources | Site inventories, tree/asset registration, restoration monitoring, ecological observations | Geospatial capture, repeat visits, media evidence, offline sync, audit | Species/ecology, sampling methods, carbon accounting, environmental standards |
| Development and humanitarian programmes | Beneficiary/site activity, service delivery, baseline/endline, monitoring and verification | Project/agent operations, forms, evidence, QA, exception tracking, reporting | Beneficiary safeguards, sampling, indicator methodology, ethics and programme rules |
| Infrastructure and utilities | Asset inventories, inspections, faults, maintenance and completion evidence | Work assignment, maps, inspections, photos, offline capture, approvals | Asset lifecycle, engineering standards, safety, work-order/maintenance systems |
| Livestock and fisheries | Herd/site records, animal health, movement, production and inspections | Identity references, field visits, location, evidence, synchronization | Species, herd/flock, animal health, movement permits, biosecurity and fisheries rules |
| Supply chain and industry | Supplier/site quality, collection, processing, batches, delivery and reconciliation | Field inspections, evidence, workflow, partner APIs, reporting | Inventory, weights/units, batch/lot, custody, accounting and logistics authority |

The shared layer must not erase sector meaning. A generic Site or Observation primitive may be reusable, but a farm, protected habitat, transformer, water point and processing facility are not interchangeable domain entities.

### 13.7 Research cadence and decisions

- Maintain a rolling 90-day opportunity horizon and a longer 12–24 month market map.
- Scan official procurement sources and public programme announcements weekly; refresh strategic/system evidence monthly or when a material change occurs.
- Maintain an evidence log with source URL, publication date, last-checked date, geography, buyer, problem, procurement stage, deadline, eligibility, required credentials, likely platform fit, gaps, confidence and next action.
- Record closed and unsuccessful opportunities too; they teach us about qualification thresholds, budgets, acceptance criteria and market structure.
- Review the opportunity portfolio monthly. Do not allow a single opportunity to consume core roadmap capacity unless it is independently approved as a bounded commercial exception.
- Reassess the portfolio if evidence shows a repeatable problem, multiple independent buyers, actual spending and platform reuse—not merely because one opportunity is large or urgent.

**Standing decision rule:** pursue opportunities that strengthen the reusable platform and can be delivered responsibly; partner where specialist credentials or regulated capabilities are required; decline work that requires misrepresenting experience, selling data without authority, building a one-customer fork, or compromising the core roadmap.



### 13.8 Additional market signals and near-term watchlist (16 December 2026)

These notices broaden the evidence beyond crop-specific platforms. They are research leads and product-learning inputs; they are not automatic bid recommendations. Verify all amendments, eligibility rules, documents and deadlines in the buyer's procurement portal before acting.

| Signal / official source | What it indicates | Reusable platform lesson | Qualification / decision |
|---|---|---|---|
| World Bank / Ethiopia LLRP II — Mid-Term Evaluation Survey, procurement ET-ILLD-571825-CS-QCBS; published 5 Dec 2026; deadline 24 Dec 2026. https://projects.worldbank.org/en/projects-operations/procurement-detail/OP00485803 | Funded request for an independent, evidence-based assessment of programme relevance, effectiveness, efficiency, emerging outcomes, sustainability and implementation performance. | Evidence collection is only one part of a larger information lifecycle: methodology, field execution, analysis, evaluation, recommendations and reporting. | Specialist evaluation/consulting assignment. Do not present Agri Field as an evaluation firm; consider a technology/data-delivery role only with a qualified lead partner and clear subcontracting permission. |
| UNOPS / Ethiopia Ministry of Agriculture — Integrated Farmer Call Center, RFP/2026/65602; published 2 Dec 2026; deadline 24 Dec 2026. https://www.ungm.org/Public/Notice/324522 | A procurement for an integrated farmer call-centre solution including supply, installation, commissioning, testing and training. | Farmers and field agents may interact through multiple channels. Future architecture should allow assisted service and case/referral integration without making a call centre the core product or duplicating farmer authority systems. | Adjacent ecosystem signal, not a direct Agri Field bid unless the full requirements show a credible field-operations/data integration component and the bidder can meet the complete solution requirements. |
| UNICEF Ethiopia — Institutional Construction Portfolio Management Services for 157 Sites, LRFP-2026-9206393; deadline extended to 29 Dec 2026. https://www.ungm.org/Public/Notice/316357 | Multi-site construction portfolio management is being procured in Ethiopia. | Potential future application of site records, inspection visits, geotagged evidence, defect tracking, milestone verification and portfolio dashboards. | Do not assume the RFP is for software. Review the full RFP and technical qualification criteria; construction management credentials and professional liability may be central. |
| AfDB project-related procurement — Kenya, Consultancy Services for Development of an Information System for Data Collection, Monitoring & Evaluation of Water Services Providers; listing dated 16 Dec 2026. https://www.afdb.org/en/documents/project-related-procurement/299 | A water-sector institution is procuring an information system for provider data collection, monitoring and evaluation. | Clear cross-sector analogue for a configurable operational data and intelligence platform, including indicators, service-provider records, reporting and governed data collection. | Kenya market research lead. Obtain and review the complete official notice and terms before judging fit, procurement stage or eligibility. |
| AfDB Ghana — Remote Appraisal Supervision Monitoring and Evaluation (RASME), launched July 2026. https://www.afdb.org/en/news-and-events/press-releases/ghana-african-development-bank-launches-digital-monitoring-platform-strengthen-project-supervision-95162 | AfDB describes a platform for field data, georeferenced information, photos, videos and maps to support supervision across agriculture, transport, energy, water and social development projects. | Confirms institutional investment in cross-sector digital project supervision. It also means Agri Field must differentiate through practical field execution, configurable operations, integrations, local delivery and customer-owned workflows—not claim to be the only platform of this kind. | Competitive/system landscape evidence. Study capabilities and interoperability; do not assume a sales opportunity or partnership. |
| UNOPS / Ethiopia Ministry of Agriculture — Digital Studio Solution, RFP/2026/65903; published 10 Dec 2026; deadline 31 Dec 2026. https://www.ungm.org/Public/Notice/325344 | The Ministry is procuring a digital studio solution with supply, installation, commissioning, testing and training. | Public institutions continue to procure digital infrastructure and capability-building. | Likely hardware/facility-oriented based on the notice description. Do not treat as a platform opportunity without reviewing the technical specification. |

### 13.9 Competitive and ecosystem implications

The presence of national platforms, donor-funded systems and institutional digital monitoring initiatives is not automatically a threat. It changes where Agri Field should compete:

- Do not compete to replace national identity, farmer registries, land records, health information systems, utility billing, financial systems or official regulatory platforms.
- Compete where organizations still need configurable work execution, offline field capture, task coordination, evidence provenance, review, exceptions, operational quality and practical integration with those systems.
- Treat large institutional platforms as potential authorities, integration partners, customers or competitors depending on their actual scope and access rules. Classify each with evidence; do not assume APIs or partnership access.
- Maintain a competitor register that records product scope, customer segment, geography, deployment model, offline behavior, interoperability, evidence/review model, pricing evidence where public, and capability gaps. Distinguish direct competitors from national infrastructure, specialist consultancies, survey firms and adjacent systems.
- Build interoperability around explicit contracts and customer authorization. An integration is not complete merely because a public API is mentioned; confirm access, data rights, identifiers, security, service levels, versioning and reconciliation.

### 13.10 Updated market portfolio interpretation

The evidence currently supports the following portfolio hypotheses, not definitive market-size or willingness-to-pay conclusions:

1. **Core horizontal problem family:** organizations need distributed work to be planned, executed, evidenced, reviewed and reported across locations and teams.
2. **Agriculture-first commercial wedge:** farmer/farm/plot operations, production and origin data remain the first domain in which Agri Field should prove the complete workflow.
3. **Strong adjacent problem families:** programme monitoring and evaluation, environmental and social safeguards, water-service monitoring, infrastructure/site inspections and multi-site asset oversight.
4. **Distinct specialist markets:** national surveys, independent impact evaluations, ecological/carbon assessments, engineering supervision and construction portfolio management often require specialist credentials, methodologies, staff and liability. Agri Field may provide technology or data operations within a qualified delivery consortium; it should not misrepresent itself as the domain expert.
5. **Institutional platform procurement:** large software/hardware procurements can have substantial integration, procurement and support requirements. Review scope before interpreting them as demand for our product.

The next market research cycle should map buyers and incumbent systems by problem family, not merely collect tender titles. For each family, estimate the number of independent buyer types, recurrence of the workflow, procurement route, specialist requirements, platform reuse and the smallest responsible service Agri Field could deliver. Keep market-size estimates clearly labelled as estimates until supported by transparent source data.

## 13.11 Competitor and adjacent-system landscape — 16 December 2026

### Purpose and method

This is a desk-research landscape, not a complete vendor census, technical benchmark, procurement evaluation or proof of customer preference. It distinguishes direct product overlap from complementary tools, national digital public infrastructure (DPI), specialist systems and institutional platforms. Vendor capability statements are treated as vendor-published claims unless independently evidenced. Public pricing is recorded only where a vendor publishes it; otherwise price is **not established from the reviewed public sources**.

The landscape is organized around six problem families:

1. Agriculture and food systems.
2. Environment and natural resources.
3. Development and humanitarian programmes.
4. Infrastructure and utilities.
5. Livestock, fisheries and other production.
6. Industrial and supply-chain operations.

### 13.11.1 Ethiopia's agricultural digital infrastructure — integrate, do not replace

| System / initiative | Publicly described role | Strategic classification | Agri Field implication |
|---|---|---|---|
| Ethiopia OpenAgriNet | National interoperable agricultural DPI intended to connect farmers, extension, markets, climate intelligence, financial services and government programmes; designed around open standards and consent-based data governance | National ecosystem infrastructure / future integration counterpart | Design for consent-aware interoperability and stable identifiers. Do not position Agri Field as another national agricultural backbone or farmer registry. |
| Ministry of Agriculture Agri-DataHub | Integrates agricultural data and systems across government agencies; includes data acquisition and curation processes | National data integration and analytics infrastructure | Exchange authorized operational data through agreed contracts; do not duplicate national aggregation and curation functions. |
| NRLAIS | Rural land administration information system for holdings, parcels and land-related transactions; uses unique holding and parcel identifiers and geospatial services | Authoritative land-administration system | A captured farm/plot geometry or farmer assertion is not a land-right record. Integrate only through authorized services and retain authority boundaries. |
| Fayda | National digital identity infrastructure referenced in Ethiopia's agricultural data ecosystem | Foundational identity infrastructure | Use approved identity verification or references where lawful and necessary; do not create a competing national identity authority or treat email/phone as a universal identity key. |
| Farmer Profiling / ATI initiatives | Farmer profiling is described as a foundational registry and targeting capability within the national digital agriculture roadmap | National farmer data capability | Agri Field may capture project-specific operational data and link to authorized farmer references; avoid building a competing national farmer registry. |
| IMISET, AGMIS, Ethio-Seed and related Ministry e-services | Specialized national systems for irrigation information, agricultural management and seed exchange | Domain-specific public systems | Treat as potential data sources or integration destinations after interface, ownership, data quality and access are confirmed. |

Sources and limitations:
- ATI, “The ATI, in partnership with COSS and Protean eGov Launch Ethiopia OpenAgriNet,” 3 February 2026: https://ati.gov.et/the-ati-in-partnership-with-coss-and-protean-egov-launch-ethiopia-openagrinet/
- ATI, OpenAgriNet socialization workshop, 27 January 2026: https://ati.gov.et/the-ati-conducts-open-agrinet-socialization-workshop/
- Ministry of Agriculture Agri-DataHub: https://datahub.moa.gov.et/
- Ministry of Agriculture e-services directory: https://www.moa.gov.et/e-services/
- NRLAIS description in the Ministry's ESIF: https://www.moa.gov.et/wp-content/uploads/2026/03/ESIF-Corrected-1.pdf
- JICA, “Connecting Data, Finance, and Farmers: Lessons from Ethiopia’s Digital Agriculture Transformation,” 9 December 2026: https://www.jica.go.jp/english/about/dx/publication/2026/1588041_72542.html
- NRLAIS technical description (World Bank Land and Poverty Conference paper, 2019): https://www.oicrf.org/-/the-innovative-national-rural-land-administration-information-system-of-ethiopia

The OpenAgriNet launch materials describe intended architecture and objectives; they do not establish the current production status, availability of APIs, onboarding process, service levels or permission for third-party access. Those require direct technical and governance verification before any integration commitment.

### 13.11.2 Agricultural software and first-mile traceability

| Platform | Publicly described capabilities | Overlap with Agri Field | Initial assessment |
|---|---|---|---|
| Farmforce | Farmer/farm/field network management, staff activity visibility, sustainability assessments, training, barcode-based traceability, audits and enterprise permissions | High in farmer/field operations, evidence, traceability and supplier network management | Direct agricultural competitor for some target customer workflows; assess customer segment, country coverage, integrations, implementation model and actual offline behavior before positioning. |
| SourceTrace DATAGREEN | Farmer enrollment, GPS farm registration, crop-area mapping, crop monitoring, field-staff management, harvest planning, procurement, traceability and analytics | High across much of the agriculture roadmap | Direct competitor / potential partner depending on buyer and workflow. A broad feature list means basic farmer/plot/visit functionality is not a defensible differentiator. |
| AgUnity / Co-op Manager | Cooperative member and farmer/fisher records, organizational and transaction data, certification records, reporting, mobile field apps and traceability partnerships | High in cooperative member operations and first-mile agricultural records | Particularly relevant Ethiopian comparator: AgUnity reports work with OCFCU and publishes an Ethiopia seed-oil implementation involving offline cooperative transactions and local reporting. Treat vendor-reported outcomes as case-study claims, not independent performance verification. |
| Cropin | Enterprise food/agriculture data platform with field and satellite data, domain models, configurable enterprise workflows, traceability, program management and APIs | High at enterprise data, field operations, traceability and intelligence layers | Large international enterprise comparator. Agri Field should not compete on breadth of AI/model catalogue; focus on practical field execution, local deployment and governed operational evidence. |
| KoboToolbox / KoboCollect | Offline mobile and browser form collection, enumerator workflows, project data and API-based export/integration | Medium to high for survey and data-readiness campaigns | Strong substitute where the buyer only needs structured data collection. Potential integration or delivery tool where the customer already uses it. |
| ODK Central / ODK Collect | Projects, roles, forms, submissions, attachments, APIs, audit logs and mobile collection workflows | Medium to high for form-centric field capture | Strong open-source/composable alternative. Its project/form/submission model does not by itself establish the full Agri Field agriculture or cross-sector domain model. |
| CommCare | Offline case management, mobile applications, multilingual support, role collaboration, case sharing/deduplication and reporting/API tiers | Medium to high for beneficiary/programme case workflows | Strong alternative in development and service-delivery programmes; also demonstrates that case management and offline operations are mature product categories. |

Sources:
- Farmforce product overview: https://farmforce.com/
- SourceTrace agriculture solutions: https://sourcetrace.com/agriculture-solutions/
- SourceTrace features: https://sourcetrace.com/features/
- SourceTrace company overview: https://sourcetrace.com/about-us/
- AgUnity: https://agunity.com/
- AgUnity Ethiopia seed-oil case: https://agunity.com/projects/seed-oil
- AgUnity Co-op Manager overview: https://doc.agunity.com/self-onboarding
- Cropin platform: https://www.cropin.com/platform/
- KoboToolbox offline collection documentation: https://support.kobotoolbox.org/data_collection_kobocollect.html
- KoboToolbox data collection methods: https://support.kobotoolbox.org/data-collection-tools.html
- KoboToolbox API: https://support.kobotoolbox.org/api.html
- ODK Central: https://docs.getodk.org/central-intro/
- ODK audit logs: https://docs.getodk.org/central-server-audits/
- CommCare public pricing and feature matrix: https://commcare.dimagi.com/pricing/

### 13.11.3 Survey, case-management and field-data collection tools

These tools are not all direct competitors. They are often the incumbent tool a programme, NGO, research firm or implementer already knows and has configured.

| Tool | Strength evidenced in public documentation | Important boundary / question |
|---|---|---|
| KoboToolbox | Android KoboCollect and web forms support offline collection; API supports JSON/CSV/XLSX exports, record submission/editing and project/user management | Determine whether a customer needs a survey tool or the wider assignment-to-review-to-operational-record lifecycle. |
| ODK | Central manages projects, users/permissions, forms, submissions and attachments; REST, OpenRosa and OData APIs; server audit logs | Evaluate form lifecycle, submission review, API integration and conflict/record semantics against actual workflows. |
| CommCare | Offline case management, multilingual apps, case sharing, child cases, deduplication and role-based plan capabilities | Strong case-centric model; assess whether the buyer's core work is beneficiary case management or multi-domain field execution. |
| SurveyCTO | Offline case management, API/field plug-in access at higher tiers, encryption and enterprise features | Strong managed data-collection alternative, particularly for research and regulated data programmes. |

Published pricing snapshots (vendor pages reviewed 16 December 2026; currency and billing terms as shown by vendors):
- CommCare: Standard $100/month billed annually, 50 users included; Pro $500/month billed annually, 250 users; Advanced $1,000/month billed annually, 500 users; Enterprise starts at $4,000/month. Extra mobile users are listed at $2/user/month. These are public vendor list prices, not Ethiopia-specific quotations.
- SurveyCTO: Basic $257/month, Pro $378/month, Advanced $765/month, FieldApp Builder from $1,080/month; Enterprise custom. The page also describes differences in storage, forms, submissions, offline case management, API access and support by tier.
- KoboToolbox and ODK public documentation reviewed here did not establish a comparable current commercial price for the specific deployment and support model relevant to an Ethiopian organization. Do not infer total cost from an open-source license or a free tier.

Sources:
- KoboToolbox: https://support.kobotoolbox.org/data_collection_kobocollect.html ; https://support.kobotoolbox.org/api.html
- ODK: https://docs.getodk.org/central-intro/ ; https://docs.getodk.org/central-server-audits/
- CommCare: https://commcare.dimagi.com/pricing/
- SurveyCTO: https://www.surveycto.com/plans/

### 13.11.4 Geospatial, environmental and natural-resource systems

| Platform | Publicly described role | Agri Field relationship |
|---|---|---|
| ArcGIS Field Maps | GIS-centred mobile work: maps, forms, tasks, geofences, location sharing and offline map areas | Strong adjacent competitor in mapping and field data collection; possible GIS integration. |
| QField / QFieldCloud | QGIS project-based field data collection/editing, offline project packages and team synchronization | Complementary/open GIS ecosystem and possible integration; not a replacement for organizational/domain workflows. |
| Open Foris Collect / Collect Earth | Specialist forest, land-use and land-cover inventories, satellite-image interpretation and spatially explicit surveys | Specialist environment/natural-resource tools; partner or exchange data rather than recreate remote-sensing interpretation. |
| Cropin Earth / platform layers | Field and satellite records, models for agriculture/forest/water and enterprise workflows | Enterprise comparator for agriculture and environment intelligence; model outputs must remain distinct from field observations. |

Sources:
- ArcGIS Field Maps overview: https://doc.esri.com/en/arcgis-field-maps/latest/get-started/get-started.html
- ArcGIS offline configuration: https://doc.esri.com/en/arcgis-field-maps/latest/prepare-maps/configure-the-map.html
- ArcGIS offline map download options: https://doc.esri.com/en/arcgis-field-maps/latest/prepare-maps/prepare-maps-for-download.html
- QField ecosystem: https://docs.qfield.org/
- QField project setup: https://docs.qfield.org/get-started/
- QField offline/synchronization guidance: https://docs.qfield.org/get-started/tutorials/advanced-setup-qfc/
- Open Foris Collect Earth: https://www.openforis.org/collect-earth/
- Open Foris Collect: https://www.openforis.org/collect/
- Cropin platform: https://www.cropin.com/platform/

### 13.11.5 Infrastructure, utilities and industrial field operations

| Platform / category | Publicly described role | Agri Field relationship |
|---|---|---|
| Trimble Unity Field | Offline field work, GIS-centric asset/location activities, configurable smart forms, inspections, work orders and service requests | Strong horizontal comparator for a future infrastructure/utility domain. |
| Trimble Unity Maintain | Enterprise asset inventory, condition, history, GIS and performance analysis for infrastructure owners | Specialist enterprise asset-management system; integrate with rather than replace asset and maintenance authorities. |
| ArcGIS Field Maps | Field collection and task workflows over ArcGIS maps and services | Strong geospatial incumbent; possible integration in asset inspection and environmental work. |
| National or enterprise asset systems | Asset registers, work orders, maintenance, inventory and engineering systems | Usually retain authority for asset identity, maintenance status, engineering approval and costs. Agri Field may capture observations, inspections and evidence under contract. |

Sources:
- Trimble Unity Field: https://www.trimble.com/en/products/trimble-unity-field
- Trimble Unity Field help: https://help.unity.trimble.com/Field/Maintain/Content/GetStarted/NavigatingTrimbleUnityField.htm
- Trimble inspections: https://help.unity.trimble.com/Field/Maintain/Content/WorkActivities/ActivityTypes/Inspections/Inspections.htm
- Trimble Unity Maintain: https://www.trimble.com/en/products/trimble-unity-maintain
- ArcGIS Field Maps: https://doc.esri.com/en/arcgis-field-maps/latest/get-started/get-started.html

### 13.11.6 Development and institutional monitoring platforms

AfDB's RASME (Remote Appraisal, Supervision, Monitoring and Evaluation) is an institutional project-supervision and M&E capability already used in Ethiopia. The AfDB Ethiopia Country Office reported refresher training in December 2025 for project implementation staff, including transport and agriculture projects, and described mobile/offline data collection, questionnaire design, field data and integration with internal and government M&E platforms. AfDB's Ghana 2 July 2026 announcement describes georeferenced field data, photos, videos and maps captured through smartphones, tablets, drones and satellite imagery. Importantly, an AfDB procurement document describes RASME as based on KoboToolbox, with a customized/private server, Kobo interface customization, structured digital data, GPS, timestamps, media and integration with corporate and external systems. Therefore, RASME is not simply an independent proprietary competitor: it demonstrates that an institution can assemble a governed monitoring solution around an existing field-data platform and specialist deployment/support. This strengthens the case for Agri Field to differentiate through complete operational workflows, domain-owned records, offline reliability, evidence/review lifecycle and integrations—not merely forms, geotags and dashboards.

Sources:
- AfDB Ethiopia RASME refresher training, 16 December 2025: https://www.afdb.org/en/news-and-events/ethiopia-country-office-holds-rasme-refresher-training-improve-project-monitoring-89721
- AfDB Ghana RASME launch, 2 July 2026: https://www.afdb.org/en/news-and-events/press-releases/ghana-african-development-bank-launches-digital-monitoring-platform-strengthen-project-supervision-95162
- AfDB RASME website development/maintenance EOI and terms of reference, including the KoboToolbox-based architecture: https://www.afdb.org/sites/default/files/eoi_-_consulting_firms_-_development_and_maintenance_of_the_rasme_website.pdf

### 13.11.7 Competitive landscape interpretation

The reviewed products cluster into distinct layers:

1. **National DPI and authoritative systems:** Fayda, NRLAIS, OpenAgriNet, Agri-DataHub and other national systems. Their role is identity, public records, interoperability, national aggregation or domain authority.
2. **Data collection and case tools:** KoboToolbox, ODK, SurveyCTO and CommCare. Their strength is forms, submissions, cases and structured collection.
3. **Agriculture value-chain platforms:** Farmforce, SourceTrace, AgUnity and Cropin. Their scope overlaps farmer networks, farm data, traceability, supplier operations, production and enterprise intelligence.
4. **GIS and environmental specialist tools:** ArcGIS Field Maps, QField and Open Foris. Their strength is spatial data, map-centric field editing, imagery interpretation and specialist inventories.
5. **Asset/work-management platforms:** Trimble Unity and similar enterprise systems. Their strength is asset inventories, inspections, work orders and maintenance workflows.
6. **Institutional programme-monitoring platforms:** systems such as AfDB RASME, plus specialist M&E and survey implementations. Their value is programme supervision, reporting and results management.

Do not label every product in these categories a direct competitor. The buyer's workflow, budget, authority model and procurement scope determine whether a system is a substitute, incumbent, integration target, channel partner or specialist provider.

## 13.12 Capability comparison and Agri Field differentiation hypothesis

### 13.12.1 Qualitative capability map

This table summarizes publicly documented emphasis, not a tested benchmark. A blank or qualified cell means the reviewed sources do not establish the capability; it does not prove that the vendor lacks it.

| Capability dimension | Survey / form tools (Kobo, ODK, SurveyCTO) | Case/programme tools (CommCare) | Agriculture platforms (Farmforce, SourceTrace, AgUnity, Cropin) | GIS / environment (ArcGIS, QField, Open Foris) | Asset/work platforms (Trimble) | Agri Field target |
|---|---|---|---|---|---|---|
| Offline capture | Core capability in mobile workflows; varies by tool and mode | Explicit core capability | Varies by product and deployment; AgUnity Ethiopia case documents offline transactions | Explicit in ArcGIS/QField; specialist workflows differ | Explicit in Trimble Unity Field | Essential, restart-safe and testable |
| Forms and structured observations | Strong | Strong | Strong in agriculture workflows | Strong for map-linked capture/surveys | Configurable smart forms | Shared runtime with version-pinned domain templates |
| Case / beneficiary management | Varies | Strong | Farmer/member records | Not usually primary | Asset records | Separate reusable people references and sector-owned entities |
| Farm / plot / crop lifecycle | Usually form-configured | May be modeled as cases | Strong | Spatial layers can represent geometry, not necessarily agricultural lifecycle | Not agricultural domain | Agriculture-owned domain capability |
| Assignment and work coordination | Project/user/form distribution | Case/team workflows | Field staff management in some platforms | Tasks/work assignments in some GIS products | Work activities, inspections and work orders | Unified organization/project/assignment lifecycle |
| Geospatial capture and mapping | GPS/geopoint support varies | Location capabilities | Strong in several ag platforms | Core strength | GIS-centric asset workflows | Shared geospatial primitives with explicit domain semantics |
| Evidence and provenance | Attachments and metadata vary | Attachments and case history | Photos, GPS, traceability and audit claims vary | Spatial/imagery provenance | Inspection attachments and activity records | Explicit source, capture time, method, integrity, status and review |
| Supervisor review | Submission review varies | Role/case workflow capabilities | Varies by product | Project/feature editing controls | Work/inspection workflows | Explicit review, correction, rejection and resubmission lifecycle |
| Offline synchronization and conflict handling | Product-specific | Product-specific | Product-specific | QField documents sync precautions; GIS data model matters | Vendor-managed sync | Backend-authoritative acknowledgement, idempotency, conflict resolution and recovery |
| Auditability | ODK documents server audit logs; others vary | Compliance/security tiers | Vendor-specific | Project/data controls vary | Activity/work records | End-to-end auditable actions, versions and evidence |
| Multi-organization tenancy | Product/project permissions | Project spaces and roles | Enterprise permissions vary | Organization/project sharing | Enterprise organization model | Tenant isolation and project-scoped authorization |
| APIs / integration | Strong documented APIs in Kobo/ODK/SurveyCTO tiers | Tier-dependent APIs | Varies by vendor and contract | GIS service/data ecosystem | Enterprise integration claims | Versioned API/event/export contracts and adapters |
| Cross-sector reuse | Form reuse, not necessarily domain reuse | Programme/case reuse | Primarily food/agriculture focus | GIS tools span sectors | Asset/utility specialization | Shared field foundation plus sector-owned domain modules |
| Local implementation and support | Must be verified per provider/partner | Global vendor support; local delivery must be checked | Country/project-specific | Partner ecosystem varies | Enterprise implementation model | Local delivery capability to be proven, not assumed |

### 13.12.2 Where Agri Field should not compete

Agri Field should not claim differentiation based solely on:
- offline forms or mobile data collection;
- farmer registration or farmer profile databases;
- GPS coordinates, polygon drawing or digital maps;
- QR codes or traceability labels;
- generic dashboards or reporting;
- configurable forms or task lists;
- generic AI, satellite imagery or crop forecasts;
- being an “all-in-one” replacement for national and enterprise systems.

These capabilities already exist in established products, public infrastructure or specialist systems.

### 13.12.3 Differentiation hypothesis to test

The defensible hypothesis is the combined operational lifecycle:

**Organization-authorized work → assignment → domain-specific field execution → offline persistence and recovery → evidence/provenance → supervisor review and correction → server acknowledgement → controlled reporting/export/integration.**

The potential differentiation is not that every individual step is new. It is that the steps are deliberately connected in a reliable, domain-aware and governed workflow that can be reused across sectors without flattening their meaning.

Agri Field should prove this through:
1. **Operational continuity:** a field agent can complete assigned work, capture evidence and resume after app closure or network loss without silent data loss.
2. **Trustworthy state:** locally saved, queued, uploaded, server-acknowledged, reviewed and accepted states remain distinct.
3. **Domain ownership:** agriculture records are not confused with land-title records, payment records or regulatory determinations; future infrastructure inspections do not become farm/plot records.
4. **Evidence quality:** each observation has source, capture method/time, responsible actor, provenance, integrity and review status.
5. **Organizational control:** project membership, assignment, data access, disclosure and revocation are scoped and auditable.
6. **Interoperability:** customers can retain existing registries, GIS, survey, finance, logistics, procurement and national systems while exchanging authorized data.
7. **Implementation practicality:** deployment, configuration, training, data migration, support and reporting can be delivered by a small team with transparent scope and cost.

This is a hypothesis, not a proven competitive advantage. It must be tested against the customer's current stack and actual willingness to pay.

### 13.12.4 Own, integrate, partner or defer

| Capability | Strategic treatment | Rationale |
|---|---|---|
| Organization/project/work assignment and field execution | **Own** | Core shared platform capability and primary product boundary. |
| Offline mobile persistence, sync, idempotency, conflict handling and recovery | **Own** | Core reliability requirement; must remain under platform control. |
| Evidence capture, provenance, review and controlled access | **Own** | Core trust and operational accountability capability. |
| Agriculture farmer/farm/plot/crop-cycle/visit/harvest/collection models | **Own as agriculture domain** | Core first specialization; do not put these entities into the generic platform foundation. |
| National identity and land administration | **Integrate** | External authorities own identity and legal land records. |
| OpenAgriNet and Agri-DataHub | **Integrate / participate in ecosystem** | National agricultural interoperability and aggregation should not be duplicated. |
| Survey forms and specialist research methods | **Integrate or partner** | Use Kobo/ODK/SurveyCTO where they already solve a buyer's survey requirement; provide operational orchestration and governed exchange where useful. |
| Advanced GIS, remote sensing and satellite interpretation | **Integrate / partner** | Use ArcGIS, QGIS/QField, Open Foris and qualified geospatial providers as appropriate. |
| Certification, EUDR legal determinations, ecological/carbon assessment | **Partner / external authority** | Requires recognized schemes, specialist methodology, evidence and legal authority. Agri Field may organize and preserve source evidence but must not certify. |
| Accounting, procurement, inventory, logistics, payments and lending | **Integrate / partner** | These remain external systems and regulated providers' authority. |
| Infrastructure asset register and maintenance authority | **Integrate** | A future inspection domain may own field observations and evidence, not the customer's authoritative asset or maintenance ledger. |
| Horizontal sector-specific entities and workflows | **Defer until sponsored pilot** | Build a domain extension only when a real sponsor and workflow justify it. |
| Buyer Intelligence and external execution services | **Defer behind validation gates** | Requires validated payer/partner, authorization, legal review and operational reliability. |

### 13.12.5 Commercial implications

- In agriculture, a buyer may already use Farmforce, SourceTrace, AgUnity, Cropin, Kobo, ODK or spreadsheets. The sales question is not “do you need an app?” It is “which operational gap remains, what does it cost, and will the buyer fund a service or integration to close it?”
- For survey and programme buyers, a field-data collection platform may already be procured. Agri Field should pursue only the additional field operations, evidence, review, delivery or local implementation scope that is clearly missing and contractually permitted.
- For environment and infrastructure, a GIS or asset-management incumbent may already be authoritative. A bounded inspection/monitoring workflow can be complementary, but only with a qualified domain partner where specialist determinations are involved.
- For national digital infrastructure, interoperability is more credible than displacement. A successful integration could create opportunity; an announced national platform alone is not a customer lead or purchase commitment.
- Public SaaS list prices are useful reference points for software category economics, not a substitute for Ethiopian willingness-to-pay research, local support costs, implementation effort, procurement terms, taxes, currency exposure or hosting requirements.

## 13.13 Competitor research gaps and next validation work

The following remain unverified and must not be presented as settled facts:

1. Current Ethiopian deployments, customer references, renewal status and actual usage of Farmforce, SourceTrace, AgUnity, Cropin, Kobo, ODK, CommCare and SurveyCTO.
2. Country-specific implementation partners, local-language support, local hosting options, data residency and support response times.
3. Actual offline behavior under low-end Android devices, long periods without connectivity, app termination, concurrent editing, large evidence files and schema changes.
4. Whether vendor APIs expose the required objects, provenance, review history, deletion/correction controls and export rights at the relevant subscription tier.
5. Pricing and total cost of ownership for Ethiopian customers, including implementation, customization, support, data migration, devices, hosting, connectivity and training.
6. The real procurement buyer and budget owner for each use case: exporter, processor, cooperative union, implementer, donor programme, government agency, utility or asset owner.
7. Whether a buyer prefers one incumbent system, an integration, a specialist provider or a new field-operations layer.
8. Whether cross-sector reuse can be demonstrated without domain leakage, excessive configuration or a customer-specific fork.

### Research plan

- **First:** build a buyer/workflow comparison for two agricultural segments (exporter/processor and cooperative/aggregator), using current systems, manual workarounds, data ownership, evidence requirements and operational costs.
- **Second:** inspect product documentation and trial environments for the three closest agricultural competitors and two open field-data alternatives. Use a fixed test script: assignment, offline capture, app restart, evidence, review, correction, sync conflict, export and API.
- **Third:** map one non-agricultural workflow (infrastructure inspection or programme verification) and identify the authoritative asset/programme system and specialist partner requirements.
- **Fourth:** obtain local implementation and pricing evidence through public procurement awards, partner listings, vendor quotations only when authorized, and customer discovery.
- **Fifth:** update the opportunity scorecard with substitute systems and integration cost. Do not count a vendor's presence in Ethiopia as proof of active demand for Agri Field.

**Decision rule:** compete only where Agri Field can demonstrate a meaningful workflow or delivery advantage; integrate where a mature system already owns the capability; partner where specialist authority or delivery credentials are required; and defer where no sponsor, budget, lawful data access or repeatable use case exists.

## 13.14 Workflow-level competitive assessment — 16 December 2026

### Evidence standard

This section is a desk review of vendor documentation, public case studies and product pages. No live tenant, device build, offline scenario, API credential or vendor quotation was available for hands-on testing. Therefore:
- **Documented** means the vendor's public source explicitly describes the capability.
- **Partially evidenced** means the source describes a related capability but not the exact lifecycle or edge case.
- **Not established** means the reviewed sources do not settle the question; it does not mean the product lacks the feature.
- Vendor case-study outcomes and performance claims are not independently audited here.

### 13.14.1 Closest agricultural product comparison

| Workflow / capability | Farmforce Origin | SourceTrace DATAGREEN | AgUnity (Ethiopia case evidence) | Implication for Agri Field |
|---|---|---|---|---|
| Farmer and family registration | Documented farmer and family records, farmer photo and unique ID | Documented farmer/family/farm/crop profiles | Cooperative/member and farmer transaction use described in case studies | Registration is table stakes; focus on duplicate resolution, source authority, consent and project-scoped operational context. |
| Farm/plot geometry | GPS-mapped field polygons | GPS geo-plotting, farm/pond perimeter and area | Public Ethiopia case materials reviewed do not establish equivalent polygon editing detail | Geometry capture is not unique. Test accuracy, geometry validation, offline basemap behavior, edit history and authority distinction. |
| Field agent activities | Growing activities, surveys, compliance workflows | Field visits, crop monitoring, photos and notes | Cooperative and field-facing workflows described | The opportunity is the complete assignment and exception lifecycle, not merely a visit form. |
| Offline operation | Farmforce says its solutions run offline | DATAGREEN says mobile apps work online and offline | Jimma case describes mobile transaction recording; detailed sync semantics not published in reviewed page | Require hands-on tests for app termination, long offline periods, duplicate retries, stale assignments and conflicts. |
| Crop/production and yield | Growing activities and yield forecasting described | Crop monitoring, harvest planning, crop stages and procurement | Coffee transaction recording described | These vendors already reach beyond farmer registration. Agri Field must scope its production and supply ledger carefully and distinguish estimates from actual receipts. |
| Traceability | Bag-level traceability, barcodes, lots and containers described | Traceability and procurement/processing/shipment described | Digital cooperative transaction records and traceability positioning | Do not claim traceability as a differentiator without proving the exact chain-of-custody and reconciliation boundary. |
| Certification / sustainability | Compliance surveys and certification support described | Certification/ICS templates and sustainability monitoring described | Sustainability/ethical trade positioning described | Capture source evidence and workflow status; do not become a certifier or imply official approval. |
| APIs / integration | Exact API contract, pricing tier and customer export terms not established in this review | Exact API contract and relevant plan entitlements not established | Exact current integration contract not established | Request technical documentation and a test tenant before claiming interoperability. |
| Implementation / support | Vendor describes tailored implementation, training and ongoing support | Vendor describes configurable SaaS modules; local delivery details not established | Ethiopia cooperative partnership and training described | Implementation capability is part of the competitive offer. Agri Field must cost and scope training, migration, support and local operations. |
| Public price | Not established | Not established | Historical case includes a farmer-facing subscription/device payment example; not a current organization SaaS quote | No competitor price should be used as a proxy for Agri Field's price or local willingness to pay. |

Primary sources:
- Farmforce Origin: https://farmforce.com/products/information-management-system-ims/
- Farmforce Connect: https://farmforce.com/products/farmer-app/
- SourceTrace farm management: https://sourcetrace.com/farm-management/
- SourceTrace agriculture solution modules: https://sourcetrace.com/agriculture-solutions/
- SourceTrace mobile application listing: https://play.google.com/store/apps/details?id=com.sts.datagreen.firmint
- AgUnity / OCFCU partnership announcement, 11 May 2023: https://agunity.com/blog/agunity-partners-with-oromia-coffee-farmers-cooperative-union-ocfcu-to-support-digital-transformation-journey
- AgUnity Jimma coffee project: https://agunity.com/projects/jimma-ethiopia

### 13.14.2 Field-data and case-management alternatives

| Workflow / capability | KoboToolbox / KoboCollect | ODK Central / Collect | CommCare | Agri Field target and gap to prove |
|---|---|---|---|---|
| Offline data capture | Documented in KoboCollect; offline web forms require prior loading/caching | Documented mobile drafts and queued/finalized submissions | Documented offline case access and updates | Must survive app process death, device restart, prolonged offline use and low storage; demonstrate atomic persistence. |
| Assignment and team coordination | Project/user/form permissions; assignment lifecycle beyond form distribution not established in reviewed sources | Project roles and form distribution; full work assignment lifecycle not established in reviewed sources | Cases can be assigned to users, shared by group/location and escalated | A unified assignment lifecycle across domain tasks, reassignments, due dates, exceptions and supervisor queues may be useful, but must be validated against CommCare's case workflows. |
| Record continuity | Submission-centric; edit methods depend on collection mode | Entities/Datasets support multi-step workflows and shared data; submissions have versions | Case is a persistent record updated across multiple forms | Agri Field needs explicit domain aggregates and history, not a generic submission database. ODK Entities and CommCare cases are important comparators. |
| Duplicate detection | Project and data-quality controls; exact automated deduplication workflow not established in reviewed source | Entity-based workflows; exact generalized duplicate-resolution capability not established in reviewed source | Configurable case deduplication rules documented | Build domain-aware duplicate candidates and human review; do not claim automated identity resolution or merge without safe rules and audit. |
| Corrections and review | Role-separated edit/validate/delete; post-submission KoboCollect correction requires web platform | Submission review states, comments, edits, versions and audit endpoints documented | Case and data management with role permissions; exact audit/version semantics need separate technical inspection | Separate correction requests, review decisions, immutable history and current accepted values. |
| Audit / provenance | Metadata and editing guidance; some edit history limitations require external logging | Server audit logs, submission audit endpoints, versioning and activity feed documented | Case history exists; exact event completeness and export semantics not established here | Preserve event history for business actions and evidence, not only form submissions. |
| APIs / export | API documentation and exports | OpenRosa, REST, OData, Entities and audit APIs | API access and exports depend on product plan and configuration | Use adapters and stable versioned contracts; customers should retain data portability. |
| Offline conflict behavior | Detailed multi-user conflict guarantees not established in reviewed source | Exact conflict-resolution semantics for concurrent entity changes require testing | Exact multi-user offline conflict semantics require testing | Test simultaneous updates, stale records, replay, retries, server validation and conflict resolution rather than assuming last-write-wins. |

Sources:
- KoboCollect offline workflow: https://support.kobotoolbox.org/data_collection_kobocollect.html
- Kobo offline collection methods: https://support.kobotoolbox.org/data-collection-tools.html
- Kobo post-submission editing and permission controls: https://support.kobotoolbox.org/editing_deleting_data.html
- ODK Collect draft/finalized/sent/edit lifecycle: https://docs.getodk.org/collect-forms/
- ODK Central submission management, audit and review: https://docs.getodk.org/central-submissions/ ; https://docs.getodk.org/central-api-submission-management/ ; https://docs.getodk.org/central-server-audits/
- ODK API and Entities: https://docs.getodk.org/central-api/
- CommCare case management: https://commcare.dimagi.com/case-management/
- CommCare deduplication: https://dimagi.atlassian.net/wiki/spaces/commcarepublic/pages/2154922056/Case+Deduplication

### 13.14.3 GIS and offline synchronization comparator

ArcGIS Field Maps is a mature comparator for map-centric field execution. Its documentation describes downloadable offline map areas, offline forms and feature edits, task workflows, and synchronization when connectivity returns. However, the behavior of simultaneous edits depends on the underlying data service: the documentation states that last-synced edit is preserved for hosted feature layers and archive-enabled nonversioned services, while versioned enterprise services use database-administered reconcile/post workflows. This illustrates why "offline sync" is not one generic feature and why conflict semantics must be explicit.

Sources:
- Field Maps overview: https://doc.esri.com/en/arcgis-field-maps/latest/get-started/get-started.html
- Offline configuration: https://doc.esri.com/en/arcgis-field-maps/latest/prepare-maps/configure-the-map.html
- Downloaded offline maps: https://doc.esri.com/en/arcgis-field-maps/latest/use-maps/download-maps.html
- Sync and concurrent edits: https://doc.esri.com/en/arcgis-field-maps/latest/use-maps/sync.html

Agri Field should not try to reproduce a full enterprise GIS. It should own operational records and field execution while using a suitable GIS renderer/provider and interoperable spatial formats. Its own sync contract must define idempotency, immutable client operation IDs, server acknowledgements, stale-version detection, merge policy, conflict queues and recovery after app termination.

### 13.14.4 Important competitive conclusion

The strongest competitors are not weak form apps. Farmforce and SourceTrace already advertise substantial first-mile agricultural capabilities; CommCare has offline cases, team assignment and deduplication; ODK has review, audit, editing and versioning; ArcGIS has mature offline maps and field sync.

Therefore, the differentiation claim must be narrower and testable:

> Agri Field aims to deliver one coherent, domain-aware operating lifecycle across organizational work assignment, field execution, offline recovery, evidence provenance, supervisor review, backend acknowledgement and controlled integration—while preserving external authority and customer data portability.

The phrase "one coherent lifecycle" is a product hypothesis, not proof that no competitor can do it. Competitor demos and buyer workflow comparisons are required before asserting superiority.

## 13.15 Practical competitive test protocol and acceptance criteria

### 13.15.1 Fixed benchmark scenario

Use the same scenario for Agri Field and any shortlisted incumbent where a trial is available:

1. An organization creates a project and a field-agent account with least-privilege access.
2. A supervisor assigns a farmer/farm visit (or, for a non-agricultural comparison, an asset inspection) to the agent.
3. The agent downloads/receives the assignment and required form/template while online.
4. The device goes offline before arrival.
5. The agent finds an existing record, registers a new record, and encounters a possible duplicate.
6. The agent captures GPS position/geometry, observations, photographs and a reason for any missing data.
7. The agent saves a draft, force-closes the app, restarts the device, and resumes the work offline.
8. The agent completes and submits locally; the UI must clearly say locally saved/queued, not server accepted.
9. Connectivity returns; the same operation is retried to test idempotency and duplicate prevention.
10. A supervisor reviews the record, requests correction, and the agent resubmits a correction.
11. Two authorized devices edit the same record from stale copies; the system must surface and resolve the conflict without silent loss of critical information.
12. An administrator exports the record and evidence with provenance, history and stable identifiers.
13. A user from another organization attempts to access the record and evidence by changing IDs or replaying requests; access must be denied and auditable.
14. The organization revokes the agent's access; future sync and data access must respect the revocation policy without silently deleting already captured work.

Run the benchmark on a low-end Android device representative of the target deployment, not only a desktop browser or high-end phone. Record app version, OS, available storage, connectivity, file sizes, test data, server configuration and timestamps. Repeat with airplane mode, intermittent connectivity, app termination, device restart and server/API outage.

### 13.15.2 Acceptance criteria for Agri Field

| Test area | Minimum pass condition |
|---|---|
| Assignment integrity | Only authorized agents receive the correct project/task scope; reassignment and cancellation states are explicit. |
| Local durability | Every confirmed local save survives app force-stop and device restart; no silent loss or duplicate record creation. |
| Offline completeness | Assigned work can be opened, captured, reviewed locally and queued without network; all required dependencies are available offline or clearly identified. |
| Evidence integrity | Original media and metadata are preserved; capture source/time/method and later transformations are distinguishable. |
| State truthfulness | Local save, queued, upload attempted, server acknowledged, supervisor reviewed and accepted are separate states. |
| Idempotency | Repeated sync requests and retries do not create duplicate business records, evidence or workflow transitions. |
| Conflict handling | Concurrent or stale updates produce a visible conflict with both versions preserved where required; critical fields are never silently overwritten. |
| Correction lifecycle | Review request, correction, resubmission and final decision are linked and auditable. |
| Authorization | Cross-tenant and out-of-scope access is denied server-side for records, media, exports and API endpoints. |
| Revocation | Revoked users cannot obtain new assignments or sync/access restricted server data; offline captured data follows a documented retention and reconciliation rule. |
| Portability | Organization can export structured records, original evidence references, stable IDs, status and audit/provenance data in documented formats. |
| Performance | Define measurable target-device thresholds for startup, task opening, map rendering, save latency, sync retry and memory/storage before pilot; do not invent pass values after testing. |

### 13.15.3 Comparative scorecard

Score each tested platform from 0–3 for each dimension:
- 0 = not supported in tested configuration;
- 1 = possible only through manual workaround or external tooling;
- 2 = supported with material limitations or configuration burden;
- 3 = supported end-to-end and passed the same test scenario.

Dimensions: offline durability; assignment lifecycle; domain records; duplicate review; GPS/geometry; evidence provenance; supervisor correction; sync idempotency; conflict handling; audit/export; tenant isolation; integration; local deployment/support; total cost of ownership.

Record separately:
- source type (vendor claim, documentation, live test, customer reference, procurement evidence);
- date and product/version tested;
- required subscription tier and add-ons;
- configuration/implementation hours;
- data migration and integration effort;
- limitations and failed test cases;
- confidence level.

Do not collapse these into a single score without displaying the underlying dimensions and evidence quality.

### 13.15.4 Immediate Agri Field product implications

1. **Preserve the current Release 1 focus.** The benchmark reinforces the need for reliable offline execution, farmer/plot operations, evidence and supervisor review. It does not justify adding advanced traceability, buyer portals, certification or new sector packs to the first release.
2. **Make duplicate review a domain workflow.** Potential farmer duplicates need candidate matching, human adjudication, source/authority references and an auditable decision; do not auto-merge on name, phone or fuzzy score alone.
3. **Define a first-class correction lifecycle.** A supervisor's correction request must not overwrite the original observation or erase evidence. Preserve submitted version, review note, corrected version and decision.
4. **Keep sync semantics explicit.** Every local operation needs a stable ID, retry-safe server handling and acknowledgement state. Critical conflicts must not be resolved by silent last-write-wins.
5. **Treat exportability as a product feature.** Customers should be able to retrieve their structured records, media references, provenance, history and identifiers without being locked into Agri Field.
6. **Build the integration boundary before duplicating specialist tools.** ODK/Kobo, GIS systems and national agricultural systems may remain part of a customer's stack. Agri Field should orchestrate and exchange records only where the customer has an authorized, valuable use case.
7. **Do not assert competitive superiority yet.** First complete the benchmark internally, then test two or three incumbent products in the exact target workflow and validate with a real buyer.

**Decision:** the competitor landscape supports continuing Agri Field's reusable field-operations direction, but it raises the bar for proof. The next product review should compare actual app behavior and operational cost, not add features based on a competitor checklist.
