# Agri Field — Multi-Agent Compatibility and Onboarding Guide

**Policy:** Provider-neutral; `AGENTS.md` is the canonical engineering contract.  
**Applies to:** ChatGPT, OpenAI Codex, Gemini, Manus, GitHub Copilot, Claude and other AI agents that can inspect or modify this repository.

## 1. Objective

Agri Field must not depend on one AI vendor, model, IDE, editor or agent runtime. Any capable assistant should be able to understand the project, perform bounded work and produce verifiable evidence by following the same repository rules.

The repository is the shared memory and source of truth. AI chat history, provider memory, model-specific project instructions and generated summaries are convenience layers; they must not override repository documents or verified code.

## 2. Canonical source of truth

Every agent must start with the root `AGENTS.md`. It defines product boundaries, source-of-truth order, technical baseline, engineering workflow, safety rules and evidence standards.

Then read only the relevant task and domain material:

1. `docs/AI_ASSISTED_ENGINEERING_OPERATING_MODEL.md`
2. `docs/AI_ASSISTED_ENGINEERING_AND_MAINTENANCE_PLAYBOOK.md`
3. `docs/AI_ENGINEERING_TASK_TEMPLATE.md`
4. The product strategy, master capability plan, architecture decision register and mobile/domain specifications relevant to the task.
5. The actual source files, tests, workflow definitions and latest evidence.

If provider-specific instructions conflict with `AGENTS.md`, follow `AGENTS.md` and report the conflict. Provider adapters should remain short pointers, not duplicate policy.

## 3. Supported agent families and entry points

| AI assistant / agent | Repository entry point | How to use it |
|---|---|---|
| ChatGPT (including ChatGPT Work or a connected coding workflow) | `AGENTS.md` | Provide repository access; ask the agent to read `AGENTS.md` and the task-relevant docs before acting. If the tool cannot automatically inspect repository instructions, explicitly attach or paste the canonical file and relevant task brief. |
| OpenAI Codex | `AGENTS.md` | Follow the root agent instructions and any more-specific nested `AGENTS.md` files. |
| Google Gemini / Gemini CLI | `GEMINI.md` → `AGENTS.md` | The root Gemini adapter points to the canonical contract. Confirm the particular Gemini product or agent has repository access and reads this file. |
| Anthropic Claude / Claude Code | `CLAUDE.md` → `AGENTS.md` | The root Claude adapter points to the canonical contract. Confirm the particular Claude product or agent has repository access and reads this file. |
| GitHub Copilot | `.github/copilot-instructions.md` → `AGENTS.md` | GitHub-specific instructions point to the canonical contract. |
| Manus | `AGENTS.md` | Connect or provide repository access, then explicitly instruct Manus to read and follow `AGENTS.md` and the task brief. Do not assume a universal automatic file-discovery convention across Manus modes. |
| Other capable AI agents | `AGENTS.md` | Use the universal onboarding prompt below; provide repository access and the relevant files. |

These files are compatibility entry points, not a claim that every product automatically discovers or honors them in every mode, plan or integration. Verify actual repository access and instruction ingestion for the specific tool being used.

## 4. Universal onboarding prompt

Copy this into any AI agent when starting work on Agri Field:

> You are working in the Agri Field repository. Before doing anything, locate and read the root `AGENTS.md` in full. Then read `docs/AI_ASSISTED_ENGINEERING_OPERATING_MODEL.md`, `docs/AI_ASSISTED_ENGINEERING_AND_MAINTENANCE_PLAYBOOK.md`, and `docs/AI_ENGINEERING_TASK_TEMPLATE.md`, plus the product, architecture and domain documents relevant to the requested task.
>
> Treat repository documentation, verified source code, tests and exact-commit runtime evidence as the shared source of truth. Do not rely on your model memory or prior chat as a substitute. Preserve Agri Field's product direction, existing capabilities, offline-first behavior, data isolation and backend authority.
>
> First report the repository, branch, base commit, relevant files, current evidence, scope, non-goals, risks and acceptance criteria. Do not edit until the task scope and authorization are clear. Make the smallest coherent change, add regression tests, run the relevant checks, independently review the diff and report exact evidence and limitations.
>
> Never expose secrets or personal/farm data. Do not weaken tests, claim unrun checks passed, merge, force-push, delete branches, deploy production, modify production data or run destructive operations without explicit task-specific authorization. Do not start a new APK build before required pre-build gates pass.
>
> If you cannot access the repository, a required file, a tool or a test environment, say so clearly. Do not invent repository state or claim an operation succeeded when it did not.

## 5. Universal task handoff format

Use `docs/AI_ENGINEERING_TASK_TEMPLATE.md` for substantial tasks. At minimum, every handoff between agents must include:

- Objective and business/product context.
- Exact repository, branch and commit.
- Relevant files and source-of-truth documents.
- Facts observed, hypotheses and unresolved questions.
- Allowed scope and explicit non-goals.
- Acceptance criteria and failure/recovery cases.
- Tests required and evidence expected.
- Privacy/security classification and approval boundaries.
- Changed files, resulting commit, checks run and results.
- Known limitations and next action.

A receiving agent must independently verify the current branch and commit rather than assuming the previous agent's state is still current.

## 6. Multi-agent collaboration patterns

### Sequential specialist handoff

Use when different models have different strengths or access:

1. Agent A inspects and produces a source-grounded plan.
2. Agent B implements only the approved scope.
3. Agent C independently reviews the diff and tests.
4. A designated integrator resolves findings, reruns checks and writes the final evidence report.

Avoid parallel edits to the same files. Assign disjoint files or independent analysis tasks if parallel work is necessary.

### Independent second opinion

Ask a second agent to review the requirement, diff, test coverage or failure diagnosis without simply repeating the first agent's conclusion. Give it the same exact commit and relevant evidence. Compare findings and verify each against source.

### Cross-agent handoff

Transfer a concise task brief, exact commit, file paths, test output and unresolved risks. Do not rely on a long chat transcript alone. The next agent should confirm the repository state before editing.

### Model disagreement

When agents disagree:

- Separate factual disagreement from design preference.
- Ask each agent for file paths, tests, logs or documentation supporting its claim.
- Check architecture decisions and product strategy.
- Run a targeted experiment when practical.
- Escalate security, schema, sync, authorization and production decisions for human approval.
- Record the final decision and rationale in the relevant repository document.

## 7. Tool and capability neutrality

The operating contract must not require a particular vendor's proprietary feature. Prefer portable assets:

- Markdown for policy, architecture, task briefs and reports.
- YAML for Maestro and CI workflows.
- JSON for structured diagnostic output where appropriate.
- Standard source code, tests and scripts.
- Git commits and pull requests for reviewable history.
- JUnit, screenshots and redacted logs for evidence.

A provider may offer useful extras such as code execution, repository connectors, autonomous agents, multimodal screenshot analysis or cloud computers. Use them when available and authorized, but keep the underlying task, acceptance criteria and evidence portable.

Do not assume every model can run tools, access private repositories, retain project context, execute Android tests or modify files. Verify the capabilities actually available in the active session.

## 8. Security and data governance across providers

- Grant least-privilege repository and cloud access.
- Review each provider's data handling, retention, training controls, region and enterprise terms before sharing sensitive project material.
- Use synthetic or redacted farmer, agent, organization and plot data.
- Never provide credentials, signing keys, tokens or private keys in prompts.
- Do not upload private evidence or precise farm boundaries unless an approved purpose-limited process explicitly permits it.
- Keep provider-generated changes on authorized working branches and inspect the diff.
- Revoke temporary access when no longer needed.

## 9. Definition of cross-agent compatibility

The repository is considered agent-portable when:

- [ ] A new agent can identify `AGENTS.md` as the canonical contract.
- [ ] Provider-specific files point to the same contract without conflicting policy copies.
- [ ] The universal onboarding prompt works as a manual fallback.
- [ ] Task briefs include enough context for a different model to continue.
- [ ] Handoffs identify exact commit and evidence.
- [ ] Tests and reports do not depend on one AI vendor.
- [ ] Privacy, autonomy and production boundaries apply equally to every provider.
- [ ] A new provider can be added with a short adapter, without rewriting the operating model.

## 10. Related documents

- `AGENTS.md`
- `CLAUDE.md`
- `GEMINI.md`
- `.github/copilot-instructions.md`
- `docs/AI_ASSISTED_ENGINEERING_OPERATING_MODEL.md`
- `docs/AI_ASSISTED_ENGINEERING_AND_MAINTENANCE_PLAYBOOK.md`
- `docs/AI_ENGINEERING_TASK_TEMPLATE.md`

**Principle:** One project contract, many AI agents, portable tasks, reviewable changes and evidence-based outcomes.
