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
