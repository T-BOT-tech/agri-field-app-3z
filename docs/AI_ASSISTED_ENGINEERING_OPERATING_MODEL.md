# Agri Field — AI-Assisted Engineering and Maintenance Operating Model

**Status:** Adopted operating direction; staged implementation.  
**Scope:** Repository development, testing, maintenance, diagnostics, documentation and release preparation.  
**Safety boundary:** This model does not authorize production deployment, production data access or autonomous release approval.

**Detailed companions:** See [AI-Assisted Engineering and Maintenance Playbook](AI_ASSISTED_ENGINEERING_AND_MAINTENANCE_PLAYBOOK.md) for the phone-first workflow, testing, diagnostics and maintenance opportunities; and [AI Agent Compatibility and Onboarding](AI_AGENT_COMPATIBILITY_AND_ONBOARDING.md) for ChatGPT, Codex, Gemini, Manus, Claude, Copilot and other agent handoffs.

## 1. Purpose

Use AI to increase engineering throughput, test coverage, maintainability and the quality of evidence while keeping the product architecture, data governance and release decisions under control. The developer's phone may be the primary control surface; repository edits, builds and automated tests should run through connected repository and cloud services where practical.

AI is an engineering assistant, not an authority over business data, security policy or production release decisions.

## 2. Operating lifecycle

**Understand → Plan → Implement → Test → Review → Diagnose → Repair → Verify → Document → Release.**

Every meaningful change should leave a traceable record of:
- the requirement and source documents used;
- the base and resulting commit;
- files and behavior changed;
- tests and checks actually run;
- screenshots, logs or reports where relevant;
- known limitations and remaining risks.

## 3. AI engineering roles

Roles are responsibilities, not a requirement to buy or operate separate AI products. ChatGPT, Gemini, Manus, Copilot, Claude, Codex or another capable agent may perform them. The workflow must remain portable across providers. One assistant may perform several roles, but review should be independent of the implementation pass.

| Role | Responsibility | Expected output |
|---|---|---|
| Engineering planner | Clarify requirements, dependencies, scope and acceptance criteria | Implementation plan and risk list |
| Implementation engineer | Make the smallest coherent source/configuration change | Reviewable diff |
| Test engineer | Add unit, integration, Maestro and regression tests | Tests and coverage rationale |
| Independent reviewer | Inspect the diff for defects, scope drift, security and architecture violations | Findings by severity |
| Failure investigator | Correlate logs, screenshots, commit and source to diagnose failures | Evidence-based root-cause assessment |
| Documentation engineer | Keep architecture, runbooks, release notes and status current | Updated docs |
| Release engineer | Verify release gates and artifact provenance | Release-readiness report, not automatic approval |

## 4. Autonomy levels

### Level 1 — Advisory
AI may inspect available evidence, explain code, identify risks, draft plans and recommend tests. No repository mutation.

### Level 2 — Controlled implementation
AI may edit an authorized working branch, add tests and run approved checks. Changes remain reviewable; it cannot merge to the integration branch or bypass required checks.

### Level 3 — Bounded automation
AI may run approved workflows, inspect artifacts, diagnose failures, prepare targeted fixes and open proposed changes. Human review remains required for security-sensitive changes, schema/data migrations, authorization, production operations and releases.

No level grants access to production secrets or permission to deploy production resources by default.

## 5. Risk classification and review

| Risk class | Examples | Minimum control |
|---|---|---|
| Low | Documentation, test descriptions, non-sensitive workflow reporting | Diff review and link/check validation |
| Moderate | Screen behavior, application logic, test infrastructure, dependency patch updates | Focused tests, affected package checks and independent diff review |
| High | SQLite schema, sync semantics, Worker authorization, identity mapping, evidence access, cryptography, security controls | Written impact analysis, regression tests, independent review and explicit human approval |
| Critical | Production deploys, remote production migrations, production data, credentials, destructive operations | Explicit task-specific authorization and controlled runbook; never autonomous |

## 6. AI-assisted capabilities to introduce progressively

1. **Repository context:** canonical `AGENTS.md`, thin provider adapters (Copilot, Claude, Gemini, where supported) and task templates.
2. **Test authoring:** generate tests from acceptance criteria and changed code; add regression cases for failure and recovery.
3. **Change-impact analysis:** map changed modules to dependent screens, database tables, API routes, sync behavior and tests.
4. **Independent code review:** inspect correctness, security, privacy, domain boundaries and accidental capability removal.
5. **Failure investigation:** summarize failed workflow steps, relevant logs, screenshots and likely source locations; separate evidence from hypotheses.
6. **Repair proposals:** prepare minimal fixes with a regression test and rerun the same failing checks.
7. **Visual regression:** compare current screenshots with approved screen baselines; classify intentional changes separately from regressions.
8. **Dependency maintenance:** review compatibility and security advisories before proposing upgrades; no unattended major upgrades.
9. **Offline/sync scenario generation:** cover app termination, retries, duplicate delivery, stale versions, conflicts, low storage and interrupted uploads.
10. **Documentation maintenance:** update architecture records, API/schema docs, runbooks and release notes alongside implementation.
11. **Operational analysis:** summarize privacy-safe crash, performance and sync metrics when telemetry is approved.
12. **Release readiness:** assemble evidence for exact commit/build; report untested and preview-only capabilities explicitly.

## 7. Testing strategy

Use layered verification rather than one broad smoke test:

- Static and repository checks: typecheck, config validation, dependency review and lint where configured.
- Unit tests: deterministic business rules, geometry, data transformations and state transitions.
- Integration tests: SQLite transactions, Worker contracts, authorization and synchronization.
- Android runtime tests: install, cold launch, five-screen navigation, permission states and native map behavior.
- Operational tests: offline capture, restart recovery, evidence queue, idempotent sync and conflict review.
- Physical-device acceptance: target Samsung Android device, GPS behavior, camera, storage pressure, network transitions and map rendering.

Maestro should assert stable screen/test identifiers and meaningful content, not merely any visible text. Capture a screenshot for each screen and for failed steps. A test not executed must be reported as Not tested. A preview-only control must not be reported as operationally complete.

## 8. Privacy and data handling

- Use synthetic or redacted farmer, agent, organization and plot data in AI prompts, logs, test reports and screenshots.
- Never send authentication tokens, API keys, personal contact details, precise farm coordinates or private evidence to general AI analysis unless an approved, purpose-limited process explicitly permits it.
- Keep diagnostic reports to technical metadata, error IDs, app/device versions and redacted stack traces.
- Apply access controls and retention limits to crash reports, artifacts and screenshots.
- Do not add third-party telemetry or AI services without reviewing data processing, region, retention, pricing and opt-out implications.

## 9. Repository and release controls

- Work on a focused branch based on the current authorized work branch; preserve unrelated work.
- Do not edit `main` directly, force-push, delete branches or merge without explicit authorization.
- Reuse existing CI workflows and test scripts. Add new workflows only when a documented gap exists.
- Keep demo, development, preview and production environments separate.
- Do not start a new APK build until pre-build checks pass and a build is needed.
- Never run production deployment or remote production migrations as a side effect of CI or AI maintenance.
- Record exact source commit, build profile, artifact ID and test evidence for every release candidate.

## 10. Standard completion report

Every AI-assisted implementation task should conclude with:

1. **Outcome:** what changed and why.
2. **Scope:** exact files/modules touched and any intentionally untouched areas.
3. **Evidence:** commands/workflows actually run and their pass/fail/not-run results.
4. **Review:** security, privacy, architecture and regression findings.
5. **Limitations:** preview-only behavior, unavailable environments and untested device cases.
6. **Next action:** one concrete, dependency-aware step.

## 11. Initial adoption sequence

- Phase 1: provider-neutral repository instructions, provider adapters and reusable task template.
- Phase 2: Maestro five-screen smoke test and screenshot/JUnit artifacts, integrated with existing CI rather than duplicated.
- Phase 3: Error Boundary and in-app non-destructive diagnostics.
- Phase 4: AI-assisted change-impact analysis, independent code review and failure triage.
- Phase 5: offline/sync scenario expansion, visual regression and privacy-safe operational reporting.
- Phase 6: bounded multi-role automation and release-readiness reporting.

The five-screen test is a starting gate, not proof that all field workflows are complete. Product acceptance continues to follow the master plan and architecture register.
