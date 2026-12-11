# Agri Field — AI Agent Instructions

These instructions apply to AI coding agents and automated engineering tools working in this repository.

## 1. Mission and product boundaries

Agri Field is an offline-first agricultural field operations and intelligence product and the first specialization of a broader Field Operations and Intelligence Platform. Preserve the established product direction and existing capabilities. Do not reduce the product to a demo, generic farmer registry, marketplace, ERP, chatbot, or a set of disconnected screens.

The initial operating model is organization/project-led: field agents are primary mobile users; supervisors coordinate and review work; farmers do not need accounts by default. Core fieldwork must remain usable offline.

## 2. Source-of-truth order

Before planning or changing behavior, consult the relevant current documents in this order:

1. The final business/product strategy and Product Vision documents referenced by the master plan, for commercial and long-term product direction.
2. `docs/MASTER_PRODUCT_CAPABILITY_REPOSITORY_IMPLEMENTATION_PLAN.md` for the consolidated capability roadmap, domain ownership and delivery sequence.
3. `docs/ARCHITECTURE_DECISION_AND_VALIDATION_REGISTER.md` for architecture decisions, alternatives, confidence and validation status.
4. `docs/MOBILE_PRODUCT_SPECIFICATION_AND_ROADMAP.md` for detailed mobile behavior and acceptance gates.
5. Relevant domain documents, including `mobile/LOCAL_DATA_ISOLATION.md`, sync contracts, mapping decisions and deployment documentation.
6. Current source code, tests, CI results, runtime/device evidence and release artifacts for implementation truth.

Planning documents do not prove that a capability is implemented. A successful typecheck, unit suite or APK build does not prove real-device or field reliability. When sources conflict, do not silently reconcile them: identify the conflict and preserve the authority order above.

**Legacy-document warning:** the root `README.md` and `replit.md` contain descriptions of an older app structure and dependency baseline that conflict with the current Expo/React Native monorepo. Do not use their old Dync/SDK 51/stub descriptions as current implementation facts. Update or replace those documents only as a separately scoped documentation task after verifying the current repository.

## 3. Current repository and technical baseline

- Monorepo package manager: pnpm; repository package manager is pinned to `pnpm@10.34.5`.
- Mobile package: `@agri-field/mobile` in `mobile/`.
- Mobile framework: Expo SDK 57 / React Native 0.86.3.
- Native map renderer: MapLibre React Native 11.5.2; it requires a native build and must not be assumed to work in Expo Go.
- Mobile local working store: SQLite, scoped by authenticated user and selected project; preserve the isolation rules in `mobile/LOCAL_DATA_ISOLATION.md`.
- Backend boundary: Cloudflare Worker; server remains authoritative for shared identity mapping, authorization, business validation, sync acknowledgement and audit.
- Structured development/validation uses non-production resources unless a task explicitly and separately authorizes otherwise.

The five established mobile areas are Home, Work, Farmers, Map and Profile. Preserve their existing experience and navigation unless the task explicitly changes a requirement and includes acceptance criteria.

## 4. Mandatory engineering workflow

For every non-trivial task:

1. Confirm repository, branch, base commit and working-tree state before editing.
2. Read the relevant source files, tests, architecture decisions and recent CI evidence. Search for all call sites and dependent modules before changing shared behavior.
3. State the intended scope, dependencies, acceptance criteria and risks.
4. Make the smallest coherent change. Avoid unrelated refactors, dependency upgrades or feature removal.
5. Add or update regression tests for changed behavior, including failure and recovery paths where relevant.
6. Run the narrowest useful checks first, then all affected package/CI checks.
7. Review the final diff independently for scope drift, data loss, privacy/security issues and missing tests.
8. Report exact commit, files changed, commands/checks run, results, limitations and remaining risks.

For changes to offline workflows, test persistence across navigation and app restart, not just rendering. For synchronization, distinguish local save, queued, sent, received, applied, conflict, rejected and failed states. Never claim synchronization or review without authoritative confirmation.

## 5. Safety and authorization boundaries

- Do not deploy production Workers, execute remote production D1 migrations, modify production data, rotate production credentials or perform destructive storage operations without explicit task-specific authorization.
- Do not add production secrets or credentials to source, client bundles, logs, screenshots, test fixtures or AI prompts.
- Do not resume identity-provider migrations or change production authentication as part of unrelated work. Keep authentication and authorization boundaries intact.
- Do not delete or reassign legacy local databases or unsynced field records. Follow the local-data isolation and recovery rules.
- Do not weaken tests, skip validation, hide failures or mark unimplemented/preview-only behavior as complete to obtain a green pipeline.
- Do not create or trigger a new APK build until required source-level and pre-build gates pass and the task calls for a build.
- Do not merge to `main`, force-push, delete branches or change production/release configuration without explicit authorization.
- Preserve unrelated work and existing branch history. Never cherry-pick historical implementations wholesale without a code and behavior gap review.

## 6. Testing and evidence standards

Use the repository's existing scripts and workflows; do not create duplicate pipelines without proving a gap.

- Mobile unit tests: `pnpm --filter @agri-field/mobile test`
- Mobile typecheck: `pnpm --filter @agri-field/mobile typecheck`
- Worker tests: `pnpm --filter @agri-field/worker test`
- Migration checks: `pnpm run test:migrations`, `pnpm run test:d1:migrations`, `pnpm run test:d1:runtime`
- Android native validation is defined in `.github/workflows/worker-ci.yaml`; use its pinned Node/Java/tooling setup rather than inventing a local variant.

For any verification claim, identify the exact commit and evidence. Separate:
- static/repository checks;
- unit/integration tests;
- native compilation and APK build;
- Android emulator runtime tests;
- physical-device tests;
- backend integration and production readiness.

A test not run is **Not tested**, not Pass. A preview-only interaction is **Preview / Not implemented**, not complete. A graceful map fallback is not equivalent to successful basemap rendering.

## 7. AI-generated changes and review

AI agents may inspect, plan, draft, implement and run approved checks within the task scope. They must:

- distinguish observed facts from hypotheses;
- cite exact file paths, test names and log excerpts when explaining findings;
- avoid broad search-and-replace without a verified call-site inventory;
- avoid speculative dependency upgrades;
- produce a concise change summary and a test/evidence report;
- disclose uncertainty and failed checks;
- request human review for security-sensitive, schema, authorization, data migration and release decisions.

Never treat an AI-generated explanation, screenshot interpretation or proposed patch as proof until validated against the repository or runtime evidence.


## 8. Provider-neutral AI agent compatibility

These instructions are the canonical contract for every AI assistant or coding agent, not only GitHub Copilot. This includes ChatGPT/OpenAI Codex, Gemini, Manus, Claude, Copilot and other capable agents. Provider-specific entry points must point back here and must not create conflicting policy copies.

Before starting work, agents should also consult `docs/AI_AGENT_COMPATIBILITY_AND_ONBOARDING.md` for provider onboarding, universal prompts and cross-agent handoff rules, and use `docs/AI_ENGINEERING_TASK_TEMPLATE.md` for substantial tasks. If a provider cannot automatically discover these files, the user or orchestrator must provide the canonical instructions explicitly. Never assume a provider has repository, shell, cloud or device access unless it is available and verified in the active session.

The repository remains the shared source of truth across models and conversations. Chat history, model memory and vendor-specific project instructions are not authoritative substitutes for the current branch, source files, tests and exact-commit evidence.
