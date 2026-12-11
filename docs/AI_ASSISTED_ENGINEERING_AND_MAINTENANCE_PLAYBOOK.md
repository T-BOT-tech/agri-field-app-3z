# Agri Field — AI-Assisted Engineering, Quality and Maintenance Playbook

**Document status:** Adopted direction; implementation is staged and evidence-gated  
**Applies to:** Agri Field mobile, backend, repository, CI/CD, testing, diagnostics, documentation and release preparation  
**Primary working branch:** `docs/ai-assisted-engineering-foundation-20261211` (verify branch head before each task)  
**Last updated:** 11 December 2026

> This playbook turns the AI-assisted engineering approach discussed for Agri Field into a repeatable operating system. It distinguishes what is already present in the repository from proposed capabilities that still need implementation and validation. It does not authorize production deployment, production data access, autonomous merging or release approval.

## 1. Executive intent

Agri Field should use AI as a practical engineering multiplier across the full product lifecycle—not merely to generate code. The goal is to let work be planned, implemented, tested, reviewed, diagnosed, repaired and documented efficiently while the project can be controlled primarily from an Android phone.

The phone is the control surface; GitHub and approved cloud services perform repository operations, builds and automated tests. AI assists with reasoning and repeatable work. The repository, automated checks, runtime evidence and human decisions remain the sources of truth.

The intended outcomes are:

- Faster and more reliable implementation without a desktop IDE.
- Earlier detection of regressions and runtime failures.
- Better continuity when work is resumed across sessions or AI tools.
- Less repeated explanation of architecture, constraints and product intent.
- More complete test coverage for offline field operations, mapping, data capture and synchronization.
- Reviewable, traceable changes with evidence attached to exact commits.
- A maintainable knowledge base that benefits future contributors and future Field platform products.

AI must not narrow Agri Field's product ambition, remove established capabilities to simplify a test, or confuse a demonstration with a production-ready workflow.

## 2. Product and engineering context that AI must preserve

Agri Field is the agriculture-first specialization of a broader Field Operations and Intelligence Platform. It is organization/project-led and offline-first.

Core principles for AI-assisted work:

1. Organizations are the paying customers; field agents are the primary mobile users; farmers are beneficiaries and do not need accounts by default.
2. The mobile app must support core fieldwork without continuous connectivity.
3. Local persistence, queued synchronization, server receipt, conflict resolution and supervisor review are distinct states.
4. The backend remains authoritative for identity mapping, authorization, shared business records, validation, sync acknowledgement and audit.
5. Integrate with existing systems where appropriate; do not assume Agri Field replaces every ERP, registry or sector platform.
6. Preserve the established Home, Work, Farmers, Map and Profile experience and the wider product roadmap.
7. Demo and preview capabilities must be visibly distinguished from real operational, persisted and server-backed capabilities.
8. Security, privacy, data residency and farmer/plot data governance are architectural requirements, not optional cleanup.

AI should consult the current product strategy, master capability/implementation plan, architecture decision register, mobile specification and relevant domain documents before proposing changes. Planning documents express intent; source code, tests and runtime evidence establish implementation status. When documents conflict, surface the conflict rather than silently choosing.

## 3. Operating lifecycle

Use the same lifecycle for every meaningful task:

**Discover → Understand → Plan → Implement → Test → Review → Diagnose → Repair → Verify → Document → Release**

Each task should leave a traceable record of:

- User/business requirement and source-of-truth documents.
- Repository, branch, base commit and working tree at task start.
- Observed facts, hypotheses and unknowns.
- Scope, non-goals, risks and acceptance criteria.
- Files and behavior changed.
- Tests and checks actually executed.
- Logs, screenshots and reports that support the result.
- Known limitations, rollback/recovery path and next action.

A task is not complete because an AI says it is complete. It is complete when its acceptance criteria are met and the evidence is recorded.

## 4. AI roles and how to use them

These are responsibilities, not a requirement to purchase multiple AI products. One assistant can perform several roles, but the review pass should be separate from the implementation pass.

| Role | Main responsibility | Deliverable |
|---|---|---|
| Product/context analyst | Retrieve and interpret requirements and prior decisions | Source-grounded requirement summary |
| Engineering planner | Break work into dependencies, scope and acceptance criteria | Implementation plan and risk list |
| Architect | Check domain boundaries, data ownership, offline/sync and integration effects | Design decision or impact note |
| Implementation engineer | Make the smallest coherent change | Reviewable source diff |
| Test engineer | Derive tests from behavior and edge cases | Unit, integration, UI and regression tests |
| Independent reviewer | Challenge the implementation for defects and unintended effects | Findings ranked by severity |
| Failure investigator | Correlate workflow logs, device evidence and source code | Evidence-based diagnosis |
| Repair engineer | Prepare a minimal fix and regression test | Targeted repair diff |
| Documentation engineer | Keep specifications, decisions, runbooks and release notes current | Updated project knowledge |
| Release-readiness analyst | Assemble exact-commit validation evidence | Readiness report; not automatic release approval |

### Recommended AI collaboration pattern

1. **First pass — understand:** inspect the relevant docs, source, tests and CI evidence.
2. **Second pass — plan:** state the problem, scope, dependencies, risks and acceptance criteria.
3. **Third pass — implement:** make the smallest coherent change and add tests.
4. **Fourth pass — challenge:** review the diff as if another engineer authored it; look for missing cases and scope drift.
5. **Fifth pass — verify:** rerun failing checks and relevant regression suites.
6. **Sixth pass — report:** record exact evidence, untested areas and next action.

Do not ask an AI reviewer to approve its own changes without a distinct review pass. For high-risk changes, require a human reviewer as well.

## 5. Phone-first engineering workflow

The preferred workflow avoids dependence on a local desktop IDE:

1. Use ChatGPT or another approved AI tool to inspect context, plan tasks, draft code, test scenarios and review diffs.
2. Keep instructions, tests, workflows and documentation as normal version-controlled text files.
3. Use GitHub's mobile app or browser to inspect branches, commits, workflow results, pull requests and artifacts.
4. Let GitHub Actions or another approved cloud runner install dependencies, compile Android code, run tests and generate reports.
5. Download only the APK, report or screenshots needed for review.
6. Use the physical Android phone for real GPS, offline, storage, permission and hardware rendering acceptance.
7. Feed redacted logs and exact failing test output back into the AI diagnosis loop.

Plain text makes the workflow accessible from a phone, but it does not remove the need for branch discipline, diff review or reliable validation. Never paste secrets, tokens, private farmer information or precise farm coordinates into an AI prompt.

## 6. Repository instruction and knowledge system

### Existing foundation

The following files are already present on the AI engineering working branch:

- `AGENTS.md` — canonical, provider-neutral instructions for all AI coding agents.
- `docs/AI_AGENT_COMPATIBILITY_AND_ONBOARDING.md` — universal onboarding prompt, provider compatibility and cross-agent handoffs.
- `.github/copilot-instructions.md`, `CLAUDE.md` and `GEMINI.md` — thin provider-specific entry points that direct agents to the canonical instructions.
- `docs/AI_ASSISTED_ENGINEERING_OPERATING_MODEL.md` — adopted roles, autonomy, risk classes and staged rollout.
- `docs/AI_ENGINEERING_TASK_TEMPLATE.md` — reusable task brief.
- This playbook — detailed end-to-end operating guidance.

### Rules for maintaining the knowledge base

- Keep one canonical home for each policy; link to it instead of copying conflicting versions.
- Record architecture choices in the architecture decision register, not only in chat or pull request comments.
- Update docs in the same change as behavior when contracts, setup, operations or acceptance criteria change.
- Mark proposals, decisions, implementation and validation as separate statuses.
- Include date/version and owner where a document needs lifecycle tracking.
- Remove obsolete instructions only after verifying their replacement and migration impact.
- Treat AI memory and conversation summaries as helpful context, not as a substitute for repository documentation.

### Reusable task brief

Use `docs/AI_ENGINEERING_TASK_TEMPLATE.md` for substantial tasks. Every task brief should identify its source of truth, allowed and excluded scope, acceptance criteria, test plan, privacy implications and final evidence.

## 7. Autonomy levels and approval boundaries

| Level | AI may do | Required control |
|---|---|---|
| 1 — Advisory | Inspect, explain, plan, draft tests and identify risks | No repository mutation |
| 2 — Controlled implementation | Edit an authorized working branch, add tests and run approved checks | Reviewable diff; no unapproved merge or production operation |
| 3 — Bounded automation | Run approved CI, inspect artifacts, diagnose failures and prepare targeted repair changes | Human review for sensitive changes and release decisions |

### Risk classification

- **Low:** documentation, non-sensitive test wording, reporting improvements. Require diff and link/check review.
- **Moderate:** screen behavior, business logic, test infrastructure and dependency patches. Require focused tests, affected package checks and independent review.
- **High:** database schema, sync semantics, Worker authorization, identity mapping, evidence access, cryptography and security controls. Require impact analysis, regression tests, independent review and explicit human approval.
- **Critical:** production deployment, production migrations/data, credentials, destructive operations and release publication. Require explicit task-specific authorization and a controlled runbook; never autonomous.

### Always-prohibited by default

- Production deployment or remote production migration without explicit authorization.
- Exposure or modification of production credentials.
- Destructive deletion or reassignment of local databases or unsynced field records.
- Merging to `main`, force-pushing or deleting branches without explicit authorization.
- Hiding failed checks, weakening tests to get a green result or claiming untested behavior passed.
- Building a new APK before required pre-build gates pass.
- Changing authentication/identity architecture as a side effect of an unrelated task.

## 8. AI-assisted testing strategy

Testing must be layered. No single smoke test proves overall field readiness.

### 8.1 Static and repository checks

Use the existing scripts and workflows for:

- TypeScript/type checks.
- Expo public configuration validation and Expo Doctor.
- Dependency and lockfile consistency.
- Linting and formatting where configured.
- Android native project generation and Kotlin/Java compilation.
- Worker and migration checks.

### 8.2 Unit tests

AI should derive deterministic tests for:

- Date and relationship validation.
- Geometry, polygon and area calculations.
- Domain state transitions.
- Form validation and normalization.
- Retry, idempotency and conflict decision rules.
- Data mapping and serialization.
- Partial failure and recovery behavior.

Generated tests must assert meaningful behavior, not implementation details that make refactoring unnecessarily difficult.

### 8.3 Integration tests

Cover:

- SQLite transactions and atomic writes.
- Local database migration and recovery.
- User/project data isolation.
- Worker request/response contracts.
- Authorization and organization/project membership.
- Sync queue ordering, retry and idempotency.
- Conflict preservation and review.
- Evidence metadata and upload lifecycle.

### 8.4 Android runtime tests

Cover:

- Clean install and cold launch.
- Demo entry without relying on an external identity provider.
- Navigation across Home, Work, Farmers, Map and Profile.
- Screen content and important actions.
- Android back behavior and repeated tab switching.
- Permission granted, denied and revoked states.
- Keyboard, scrolling, safe areas and system navigation bars.
- Map initialization, style loading and failure recovery.

### 8.5 Physical-device acceptance

Use the target Samsung Android phone for:

- Real GPS and location accuracy behavior.
- Map pan/zoom and vector rendering on physical hardware.
- Airplane mode and weak/intermittent connectivity.
- App backgrounding, force-stop and restart.
- Local database persistence and storage pressure.
- Camera/evidence capture and permissions where applicable.
- Battery, memory and responsiveness during realistic field sessions.

A cloud emulator supplements physical-device testing; it does not replace it.

## 9. Maestro and GitHub Actions

### Purpose

Maestro provides declarative end-to-end UI flows. GitHub Actions provides a repeatable cloud runner that can build a test APK, launch an Android emulator, execute Maestro and save reports.

### Existing implementation

- `.maestro/smoke-test.yaml` — initial navigation and content assertions for the five core screens.
- `.github/workflows/maestro-android-smoke.yml` — workflow that runs repository checks, generates a debug APK, validates the Maestro flow, runs it on an Android emulator and uploads available artifacts.

The current flow uses stable test identifiers and visible content. It enters the isolated local demo; it does not require an identity provider.

### Important limitations

- The current five-screen flow is a smoke test, not full workflow acceptance.
- It checks that screens and key anchors appear; it does not prove every control works.
- The map smoke step checks screen availability and controls, not map tile availability, offline basemap readiness, GPS accuracy or polygon correctness.
- An emulator pass does not prove physical Samsung device behavior.
- A failed or skipped workflow must be diagnosed from its actual job and step result.
- A report artifact is useful only when it contains the expected screenshots, JUnit output and logs; verify artifact contents rather than assuming they exist.

### Recommended future Maestro suites

Keep flows small and modular:

- `01-navigation.yaml` — launch, demo entry, five tabs, back navigation.
- `02-farmer-registration.yaml` — required fields, validation, local save, list update.
- `03-farm-relationship.yaml` — farm creation, date validation, relationship persistence.
- `04-plot-linking.yaml` — selection required, valid linking and persistence.
- `05-map-capture.yaml` — polygon vertices, undo, area, save, invalid geometry and map errors.
- `06-offline-restart.yaml` — airplane mode, save, kill/relaunch and recovery.
- `07-sync-recovery.yaml` — queued state, retries, duplicate delivery, conflicts and acknowledgement when a controlled test backend is available.

Use stable `testID` values rather than fragile text selectors wherever practical. Use meaningful assertions tied to the expected screen and action. Avoid generic “any text exists” assertions: a stray label can pass even when the intended content is broken.

### Workflow integration policy

- Prefer extending existing CI rather than creating overlapping workflows.
- Use push, pull-request and manual triggers according to cost and usefulness.
- Run fast unit/static checks before building the emulator APK.
- Pin important tool versions and review version changes deliberately.
- Upload screenshots, JUnit reports and redacted logcat as artifacts with limited retention.
- Use concurrency cancellation to avoid wasting runner minutes on superseded commits.
- Preserve the exact commit SHA in the report.
- Never expose secrets in workflow output or artifacts.

### Expo Workflows and alternative cloud services

Expo EAS Build/Update/Hosting and Expo Workflows can complement GitHub Actions for Expo-native build and delivery needs. They should not automatically duplicate the same emulator test. Adopt an additional system only when it offers a concrete benefit—such as build integration, device coverage, update validation or operational simplicity—that the current pipeline cannot provide.

Appetize, Run Cloud, Genymotion and similar hosted device services are optional alternatives for interactive device testing. Their current pricing, free limits, architecture support, privacy terms and APK compatibility must be checked before use. Do not assume a free tier, spend credits or create a paid account without approval.

## 10. React Native error handling and in-app diagnostics

### Error Boundary

A root-level React Error Boundary should provide a controlled fallback instead of leaving a React subtree blank after a render-time JavaScript exception.

Recommended behavior:

- Catch render/lifecycle errors in covered React components.
- Show a clear, non-sensitive recovery screen with retry or safe navigation where appropriate.
- Record a redacted error identifier, screen name, app version and diagnostic timestamp.
- Provide a developer-only diagnostic detail view when enabled.
- Avoid exposing stack traces, personal data or secrets in the normal user interface.

An Error Boundary does **not** catch every failure. It does not, by itself, catch native process crashes, all asynchronous errors, every event-handler exception, OS termination or failures outside its component tree. Add carefully controlled global JavaScript error handling and native crash evidence where appropriate. Never claim that an Error Boundary prevents native crashes.

### In-app Self-Check & Verification

Build a read-only, non-destructive diagnostic feature, preferably under Profile → Field Readiness or a developer-only diagnostics section.

Suggested checks:

| Check | What it should establish | What it must not claim |
|---|---|---|
| App/build identity | App version, build number, environment | That a release is production-ready |
| Local database | Open/read/write/transaction/rollback health using a disposable diagnostic record | That all user records are correct |
| Local persistence | A diagnostic value survives a controlled app restart when the test is explicitly run | That every business workflow is complete |
| Data isolation | Current local scope metadata is valid without exposing records | That server authorization is verified |
| Network | Reachability to an approved health endpoint, when online | That sync is complete |
| Sync queue | Counts by safe state and latest error category | That queued records were received by server |
| GPS | Permission state and whether a location fix is available | That GPS accuracy is sufficient for surveying |
| Map | Native map view initialization, style request outcome and tile availability | That offline map coverage exists unless verified |
| Storage | Available app storage estimate and evidence queue health | That a future upload will succeed |
| Navigation | Screen mount/route checks using approved test hooks | That all interactions on each screen work |

Diagnostics must be opt-in, read-only by default, and safe to run without changing farmer/farm/plot records. Any write test must use a disposable, namespaced diagnostic record and clean up safely. Do not automatically navigate through the user's active work or submit forms during a self-check.

### Diagnostic report format

A report should include:

- Report ID and timestamp.
- App version/build and environment.
- Device model and Android version.
- Check name, status (Pass / Warning / Fail / Not run), duration and redacted message.
- Relevant error IDs and sanitized stack snippets.
- Network state and permission states.
- No farmer names, phone numbers, exact plot coordinates, authentication tokens or evidence contents.

Provide Copy/Share only after a privacy review and with a preview of the report contents. The app should clearly distinguish local diagnostics from server-side health.

## 11. Crash reporting and Android logs

### Optional crash-reporting service

Sentry or an equivalent service may provide crash/error aggregation and release health. It is not a prerequisite for the current smoke test and is not yet adopted by this playbook as an installed dependency.

Before adoption, evaluate:

- Personal and location data collected by default.
- Stack trace and breadcrumb scrubbing.
- Data region, retention, access control and deletion policy.
- Free-tier limits and future cost.
- Android native crash support and Expo SDK compatibility.
- Sampling, offline buffering and network usage.
- Consent, disclosure and organizational governance.

Do not send precise coordinates, farmer records, evidence or credentials to telemetry by default.

### Android Logcat

For a native crash or unexplained app exit, collect Android logcat around the exact reproduction. A phone-based log reader can be convenient; Shizuku/Wireless Debugging may require device pairing and permissions and should be treated as optional.

Prefer the CI emulator's captured logcat when reproducing in CI. For physical devices, collect only the relevant time window and package/process filters. Redact identifiers and secrets before sharing logs. Logcat can reveal native stack traces that a JavaScript Error Boundary cannot.

## 12. AI-assisted maintenance opportunities

The following opportunities extend beyond generating YAML and workflow files.

| Opportunity | AI-assisted activity | Value | Control |
|---|---|---|---|
| Requirement-to-test generation | Convert acceptance criteria into test cases and assertions | Fewer missed requirements | Human review against source requirements |
| Change-impact analysis | Trace changed files to screens, domain services, schema, API and tests | Catch downstream regressions | Verify dependency map against source |
| Automated PR review | Review diff for correctness, security, privacy and architecture | Earlier defect detection | Treat AI findings as review input, not final approval |
| CI failure triage | Summarize failed step, log excerpt, likely cause and next experiment | Faster diagnosis | Exact commit and log evidence required |
| Regression test generation | Add a test for every confirmed bug before or with the fix | Prevent recurrence | Test must fail before fix where practical |
| Visual regression analysis | Compare screenshots with approved baselines | Catch clipped layouts, spacing and missing controls | Distinguish intended UI changes from regressions |
| Offline scenario generation | Generate interruption, restart, low-storage and retry cases | Stronger field reliability | Validate against real data lifecycle |
| Sync protocol analysis | Review idempotency, ordering, conflicts and retry semantics | Protect field records | High-risk review and backend tests |
| Database migration review | Analyze forward/backward compatibility and recovery | Safer local upgrades | Human approval; never auto-run production migrations |
| Security review | Inspect auth boundaries, permissions, secrets and data leakage | Reduce security exposure | Human security review for high-risk findings |
| Dependency intelligence | Check compatibility, changelogs and security advisories | Controlled maintenance | No unattended major upgrades |
| Documentation synchronization | Update API docs, architecture records, setup and runbooks | Less knowledge drift | Verify docs match actual code |
| Localization support | Check text overflow, missing translations and locale-sensitive formats | Better field usability | Native speaker review for critical wording |
| Accessibility review | Identify touch target, contrast, labels and screen-reader gaps | More inclusive field use | Test on actual device |
| Performance investigation | Correlate slow screens, startup, map rendering and memory evidence | Better performance | Measure before optimizing |
| Synthetic test data | Generate realistic but non-identifying test organizations/farmers/plots | Reproducible testing | Never use real personal data |
| Release notes | Summarize user-visible changes and known limitations | Clearer release communication | Tie notes to merged/validated commits |
| Knowledge retrieval | Find relevant prior decisions and docs for a new task | Less repeated context | Repository docs remain authoritative |
| Capability-gap tracking | Compare roadmap acceptance criteria to implementation and tests | Prevent demo from being mistaken for delivery | Evidence-backed status only |
| Operational intelligence | Summarize redacted sync failures and app health trends | Faster support and prioritization | Approved telemetry and privacy controls |

### High-value future AI loops

**Bug-to-regression loop**
1. Capture issue and evidence.
2. AI classifies UI, JavaScript, native, data, network or permission failure.
3. AI locates likely source and proposes a reproduction.
4. Add a regression test.
5. Apply the smallest fix.
6. Run the regression and affected suites.
7. Compare before/after screenshots or logs.
8. Record root cause and prevention.

**Change-to-quality loop**
1. Read task and source docs.
2. Identify impacted domains and screens.
3. Generate acceptance tests.
4. Implement.
5. Run unit, integration and UI tests.
6. Perform independent review.
7. Produce a change-impact and verification report.

**Release-readiness loop**
1. Freeze an exact candidate commit.
2. Run static, unit, integration and native compile checks.
3. Run Maestro emulator suite.
4. Verify artifact provenance.
5. Perform physical-device acceptance.
6. List untested scenarios and open defects.
7. Human release decision.

## 13. Visual quality and screenshot-based engineering

Screenshots are valuable test evidence, but AI interpretation must be checked against the actual UI and source.

For every screenshot finding:

- Identify page/screen and region.
- Record exact visible text when readable.
- Classify as OK, UI issue, crash/error or blank screen.
- Separate app UI from Android system UI and third-party overlays.
- Distinguish confirmed defect from suspected root cause.
- Link the issue to a source file or runtime reproduction when possible.
- Add a test or explicit manual acceptance step for the correction.

Use approved baseline screenshots for Home, Work, Farmers, Map and Profile. Keep device size, OS version, font scale and theme consistent when comparing. Mask personal data. Do not treat a screenshot as proof that an action persists or syncs.

## 14. Data privacy and responsible AI use

Agri Field may handle personal, organizational, geographic and operationally sensitive information.

Mandatory safeguards:

- Use synthetic or redacted data in prompts, test fixtures, screenshots and reports.
- Never expose access tokens, API keys, passwords, signing credentials or private keys.
- Do not send farmer names, phone numbers, precise coordinates, farm boundaries or evidence to general AI services unless an approved purpose-limited process permits it.
- Apply least privilege to GitHub, cloud accounts, CI secrets and diagnostic services.
- Keep secrets out of source, client bundles, logs and artifacts.
- Set retention limits for screenshots, JUnit reports, logcat and crash events.
- Review vendor processing terms, region, retention, cost and access before connecting a new AI, telemetry or device-testing service.
- Avoid enabling broad autonomous permissions when a narrow task-specific permission is sufficient.

## 15. Metrics for measuring whether AI assistance is helping

Measure outcomes, not the number of generated lines or prompts.

Suggested engineering indicators:

- Change lead time from accepted task to validated commit.
- First-pass CI success rate.
- Regression defects per release.
- Time from CI failure to evidence-based diagnosis.
- Percentage of defects with regression tests.
- Percentage of core screens covered by stable automated assertions.
- Offline restart and sync recovery test coverage.
- Escaped defects found on physical devices.
- Percentage of release claims supported by exact-commit evidence.
- Documentation freshness for changed domains.
- AI-generated findings confirmed as valid versus false positives.
- Cost and time spent on cloud runners, telemetry and device testing.

Do not optimize for a green pipeline by weakening assertions or excluding difficult scenarios.

## 16. Adoption roadmap

### Phase 1 — Provider-neutral repository context foundation
**Status: Present on the working branch.**
- Canonical AI agent instructions in `AGENTS.md`.
- Provider-neutral onboarding guide and universal prompt.
- Thin entry-point adapters for GitHub Copilot, Claude and Gemini.
- ChatGPT/Codex, Manus and other agents supported through the canonical instructions and explicit onboarding prompt when automatic discovery is unavailable.
- Operating model, reusable task template and detailed playbook.

### Phase 2 — Five-screen automated smoke test
**Status: Initial implementation present; runtime result must be verified.**
- Maestro flow for Home, Work, Farmers, Map and Profile.
- Stable test identifiers.
- GitHub Actions Android emulator workflow.
- Screenshots, JUnit output and logcat artifacts.
- Resolve actual workflow failures before declaring pass.

### Phase 3 — Screenshot-confirmed UI and form corrections
**Status: Findings identified; fixes must be implemented and tested.**
- Map style loading/retry/offline states.
- Android safe-area and navigation-bar overlap.
- Form placeholder contrast.
- Work view scroll restoration.
- Date and plot-selection validation usability.

### Phase 4 — In-app Error Boundary and Self-Check
**Status: Proposed; not yet established as implemented.**
- Root Error Boundary and safe fallback.
- Read-only diagnostics.
- Redacted report export.
- Local database, GPS, map, storage and sync queue health checks.

### Phase 5 — AI-assisted engineering loops
**Status: Planned.**
- Change-impact analysis.
- Independent AI review.
- CI failure triage.
- Regression test generation.
- Screenshot comparison and documentation updates.

### Phase 6 — Expanded field-operation verification
**Status: Planned.**
- Farmer/farm/plot workflows.
- Offline restart and sync recovery.
- Evidence capture.
- Conflict review.
- Physical-device acceptance.

### Phase 7 — Controlled operational intelligence and release readiness
**Status: Future; subject to privacy and governance review.**
- Optional crash telemetry.
- Redacted operational health summaries.
- Release evidence pack.
- Human-controlled release approval.

Do not skip phases merely to add more tools. Adopt the smallest capability that closes a real reliability or productivity gap.

## 17. Definition of done for AI-assisted tasks

A task may be marked complete only when:

- [ ] Its requirement and source-of-truth documents are identified.
- [ ] The exact repository and branch are verified.
- [ ] Scope and non-goals are respected.
- [ ] Changed behavior has acceptance criteria.
- [ ] Appropriate regression tests are added or updated.
- [ ] Required checks have actually run.
- [ ] The final diff has been independently reviewed.
- [ ] Security, privacy and data-isolation effects are assessed.
- [ ] Untested environments and limitations are disclosed.
- [ ] Exact commit and evidence are recorded.
- [ ] Documentation is updated where behavior or operations changed.
- [ ] Production and release boundaries were respected.

## 18. Standard AI engineering completion report

Every substantial task should end with this report:

1. **Outcome:** what changed and why.
2. **Repository state:** repository, branch, base commit and resulting commit.
3. **Scope:** files/modules changed and important areas not changed.
4. **Tests:** each check marked Pass, Fail, Blocked or Not run.
5. **Runtime evidence:** emulator/device, OS, screenshots, logs and artifacts.
6. **Independent review:** findings and their disposition.
7. **Privacy/security:** data exposure and boundary review.
8. **Limitations:** preview-only behavior, unavailable environments and unresolved risks.
9. **Recovery:** rollback or safe recovery approach.
10. **Next action:** one concrete dependency-aware step.

## 19. Current status and explicit non-claims

At the time of this document:

- The AI instruction and operating-model foundation exists on the dedicated working branch.
- The initial Maestro five-screen flow and GitHub Actions workflow exist on that branch.
- The workflow's intended checks include mobile tests, typecheck, Expo configuration validation, Expo Doctor, Android native compilation, APK assembly and emulator UI execution.
- The existence of a workflow file does not prove that its latest run passed.
- A successful source test or native compile does not prove that the APK works on the physical Samsung device.
- The in-app Error Boundary, Self-Check feature, Sentry/telemetry integration, expanded Maestro suites and advanced AI maintenance loops are proposed future work unless separately verified in source.
- No production deployment or production data operation is authorized by this document.

Always refresh the branch head and actual CI/device evidence before reporting current status.

## 20. Related repository documents

- `AGENTS.md`
- `docs/AI_AGENT_COMPATIBILITY_AND_ONBOARDING.md`
- `CLAUDE.md`
- `GEMINI.md`
- `.github/copilot-instructions.md`
- `docs/AI_ASSISTED_ENGINEERING_OPERATING_MODEL.md`
- `docs/AI_ENGINEERING_TASK_TEMPLATE.md`
- `.maestro/smoke-test.yaml`
- `.github/workflows/maestro-android-smoke.yml`
- `docs/MASTER_PRODUCT_CAPABILITY_REPOSITORY_IMPLEMENTATION_PLAN.md`
- `docs/ARCHITECTURE_DECISION_AND_VALIDATION_REGISTER.md`
- `docs/MOBILE_PRODUCT_SPECIFICATION_AND_ROADMAP.md`
- `mobile/LOCAL_DATA_ISOLATION.md`

---

**Operating principle:** Use AI to accelerate the work, automation to produce repeatable evidence, repository documentation to preserve knowledge, and human judgment to protect product direction, data and release decisions.


## 21. Multi-provider and multi-agent operation

Agri Field is not tied to GitHub Copilot or any single AI provider. ChatGPT, OpenAI Codex, Gemini, Manus, Claude, Copilot and other capable agents may participate in planning, implementation, testing, review, diagnosis and documentation, subject to the capabilities and permissions actually available in each session.

Use `AGENTS.md` as the canonical project contract. Provider-specific instruction files are thin adapters only. The universal onboarding prompt, provider compatibility matrix and handoff process are maintained in `docs/AI_AGENT_COMPATIBILITY_AND_ONBOARDING.md`. If an agent cannot automatically read repository instructions, explicitly provide the canonical file and task-relevant documents. Do not assume that a provider supports repository connectors, shell access, cloud builds, persistent memory or autonomous code changes unless verified.

Prefer portable Markdown, YAML, source code, tests, Git history, JUnit reports, screenshots and redacted logs. Keep task briefs and evidence independent of a vendor's proprietary memory or chat history. When multiple agents collaborate, assign clear roles, avoid concurrent edits to the same files, transfer the exact commit and evidence, and require an independent review pass. Apply the same privacy, authorization, validation and production safeguards to every provider.
