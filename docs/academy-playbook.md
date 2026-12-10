# Anthropic Academy Playbook for Claude Code

*Prepared for Avik Kanrar · from the Anthropic Academy paths he completed (Developer, Developer Foundations and Professional prep, Architect, Architect Professional prep, Forward Deployed Engineer), December 2026. Works for any new project.*

## How to use this file

A new Claude Code session remembers nothing. It only knows what it reads from files. So:

1. **Part 1** is a ready `CLAUDE.md`. Copy it into the root of your new project as `CLAUDE.md`, fill in the `<...>` parts and delete what does not apply. Keep it short. A short CLAUDE.md is followed better than a long one.
2. Save this whole file in the new project as `docs/academy-playbook.md`. Part 1 tells Claude to read it when it sets up the project or builds an AI feature.
3. To use the rules in **every** project on one computer, put Part 1 (without the project lines) in `~/.claude/CLAUDE.md`.
4. First message to a new session: *"Read CLAUDE.md and docs/academy-playbook.md. Then set up this project as Part 2 says, one step at a time, and ask me before each step."*

---

# Part 1 · CLAUDE.md starter (copy this)

```markdown
# <Project name>

<One line: what it is and who uses it.> Requirements: `docs/prd.md`. Specs: `docs/specs/`.
Build only from an approved spec. If the spec is unclear or silent, stop and ask; never invent a business rule.

# Commands
- Build: `<command>` (warnings are errors)
- Test: `<command>`
- Lint: `<command>`
- Run: `<command>` → `<url>`

# How to do a task
1. Read the spec section first. Use plan mode for any change touching more than one file; show me the plan.
2. Write the tests first, one or more per spec rule, named after the rule.
   For a bug: first a test that fails because of the bug, then the fix.
3. Make them pass. If a test fails, fix the code, not the test. Change a test only when the spec changed, and say which rule.
4. Before you say a task is done: run build, tests and lint, and paste the result. Read your own diff.
5. Finish with a pull request from a branch. Never push to main.

# Rules that always apply
- Nothing hard-coded: values users see or rules use (dates, limits, fees, names, texts, links) come from settings or master data. Code keeps only a safe default.
- All validation on the server. The screen only helps the user.
- Every change to configuration, status or important data is audited.
- Messages for users are plain English: what went wrong and how to fix it. Never show technical errors.
- No real personal data anywhere: code, tests, seed data, prompts. Use generated fake data.
- Secrets only in `.env` (never read it, never commit it). `.env.example` lists the names.
- Ask before anything that cannot be undone or that touches shared systems (databases, deployments, emails).

# When compacting
Keep: the spec and rule numbers being built, the issue number, the branch, open questions, failing tests with their errors, files changed so far.

# Reference
When setting up the project, writing skills, agents or hooks, or building an AI feature, read `docs/academy-playbook.md`.
```

---

# Part 2 · Setting up a new project (once)

Do these in order. Each one is small. Commit each one.

| # | What | Where | Why (Academy lesson) |
|---|---|---|---|
| 1 | `CLAUDE.md` from Part 1 | project root | Onboarding note read every session. Start lean; add a line only when you correct Claude twice for the same thing. |
| 2 | Rules per area (API, web, database) | `.claude/rules/<area>.md` with `paths:` at the top (for example `paths: ["api/**"]`) | Loads only when Claude works on those files, so CLAUDE.md stays short. Without `paths:` it always loads. |
| 3 | Permissions | `.claude/settings.json` | `deny` reading `.env*` and secret files; `deny` dangerous commands (database update on shared DB, force push, `rm -rf`). Deny always wins over allow. |
| 4 | Hooks (guarantees Claude cannot skip) | `.claude/settings.json` + `.claude/hooks/` | See the hook table below. "If it must happen every time, put it in a hook, not in CLAUDE.md." |
| 5 | Skill: **verify** | `.claude/skills/verify/SKILL.md` | First skill to build. Runs tests, lint, build; reads the diff; checks no test was weakened; ends with `Result: PASS` or `Result: FAIL`. |
| 6 | Skill: **build-from-spec** | `.claude/skills/build-from-spec/` | Read spec → plan → tests first → code → verify. |
| 7 | Skill: **pr-ready** | `.claude/skills/pr-ready/` | Update from main, verify, ask the reviewer agent, commit, push, open PR from the template. |
| 8 | Agent: **code-reviewer** | `.claude/agents/code-reviewer.md` | Fresh eyes. Tools: Read, Grep, Glob, Bash (for `git diff`); no Edit or Write. Fixed output format (below). |
| 9 | Agent: **test-writer** | `.claude/agents/test-writer.md` | Writes tests from spec rules before code exists. |
| 10 | PR template | `.github/pull_request_template.md` | Sections: What this does · Spec rules and tests · Still open · In your own words (the developer writes it) · Verification checklist · After the merge. |
| 11 | CI | `.github/workflows/ci.yml` | Build, tests, lint on every PR. Branch protection on main. |
| 12 | Decision log, runbook, control register | `docs/decisions/decision-log.md`, `docs/runbook.md`, `docs/controls/control-register.md` | Every decision: date, who decided, decision, rejected alternatives, trade-off, status. Every rule: control, owner, evidence (test name). |

### Hooks worth having

| Event | Use | Notes |
|---|---|---|
| **PreToolUse** on `Write\|Edit` | Secret scan: block writing keys, passwords, connection strings into files | Can block. Exit code 2 = blocked, the message goes back to Claude. |
| **PreToolUse** on `Bash` | Guard: block commands on shared databases, force push, reading `.env` | Matcher picks the tool; narrow by command. |
| **PostToolUse** on `Write\|Edit` | Formatter and linter on the changed file | Too late to block, but feeds problems back. Keep it fast. |
| **Stop** | Test gate: run the tests for what changed; refuse to finish when they fail | Pair with any automatic permission mode. |
| **SessionStart** with matcher `compact` | Print a short summary of the task after compaction | Re-injects context. Use this, not PostCompact. |

Exit codes: `0` = OK; `2` = block (stderr goes to Claude); any other code (even `1`) = **not** blocking. Use `$CLAUDE_PROJECT_DIR` in hook paths, never your home path.

### Reviewer output format (put it in the agent file)

```
- Summary
- Critical (with file and line)
- Major
- Minor
- Checks: build / tests / lint / no weakened tests → Result: PASS or FAIL
- Obstacles (setup problems, workarounds)
- Verdict: Approve / Needs changes
```
A defined output format makes a subagent stop at the right place and report the same way every time.

---

# Part 3 · Working with Claude Code every day

**The one loop to remember: Explore → Plan → Code → Commit.**

- **Plan mode first** (Shift+Tab) for anything bigger than one file. Read the plan. Correcting a plan is cheap; correcting code is not.
- **Give a checkable "done"**: "done when these 6 tests pass and the build is clean", not "make it work".
- **Small tasks, one branch each, one pull request each.**
- **Read the diff, not the summary.** Look for: changes you did not ask for, **weakened or deleted tests**, new packages, **hard-coded values**.
- **Bug fix = failing test first.** Write the test, see it fail for the expected reason, commit it, then fix without touching the test.
- **"If a test fails, fix the code, not the test."**
- **Fresh eyes:** ask the code-reviewer agent (a fresh session with no memory of how the code was built) before every PR.
- **Correct twice → write it down.** The second time you correct the same thing, add one line to CLAUDE.md or a rules file.
- **Context is a budget.**
  - `/context` shows what fills it.
  - `/compact Focus on <task>` keeps what matters.
  - `/clear` before a new, unrelated task.
  - Turn off MCP servers you are not using.
- **Rewind:** press Esc twice to go back to any earlier prompt (code and conversation). Shell effects such as installs are not undone.
- **Effort before model:** start at the default effort, change one level at a time. Change the model only when effort did not fix it.
- **Parallel work:** one worktree per session (`claude --worktree <name>`), split by files. The limit is how much you can review.
- **Verify in proportion to how little you watched.** Unattended work needs tests as a gate (Stop hook), not trust.

### Which tool for which job

| Need | Use |
|---|---|
| Always-on standards and constraints | `CLAUDE.md` (short) and `.claude/rules/` |
| A procedure you typed twice | **Skill** (`.claude/skills/<name>/SKILL.md`, under 500 lines; scripts in `scripts/`, run them, don't read them) |
| Isolated work with a summary back (research, review) | **Subagent** (`.claude/agents/<name>.md`) |
| Something that must happen every time | **Hook** |
| Another system's data or tools | **MCP server** (prefer an existing command-line tool like `gh` when there is one) |
| The same setup in many projects | **Plugin** (skills + agents + hooks in one installable package) |

**Subagent warnings:**
- Don't use a subagent to run tests: it hides the output.
- Don't use subagents for chained steps where each depends on the last.
- Don't give them "expert" personas.
- Subagents do not see skills you loaded or your conversation.
- The skill's description decides when it triggers: say what it does, **when** to use it, and the words people actually type.

### Permission modes

| Mode | Use for |
|---|---|
| Manual (default) | Unknown or risky work |
| Accept edits | Normal coding in a trusted repo |
| Plan | Research and planning, no edits |
| Auto | Long tasks; a classifier blocks dangerous actions. It checks danger, **not correctness**, so pair it with tests |
| Don't ask | CI and scheduled runs: only pre-approved tools |
| Bypass | Never on your computer; only inside a throwaway container |

---

# Part 4 · What the courses teach (reference)

## 4.1 What the model is good and bad at

- **It predicts the next word.**
  - Strong on well-trodden paths.
  - Mistakes concentrate in **specifics**: names, dates, numbers, citations, links, quotes. Check those.
- **Knowledge stops at a date.** Live or local facts come from tools, search or your own data.
- **Working memory (the context window) is a cliff, not a slope.**
  - Important instructions go at the start or the end.
  - It does not learn from your corrections; write them down.
- **Steerability:**
  - Short, concrete, checkable instructions work.
  - When it follows the letter, not the spirit, **restate the goal**; don't shout.
- **Confident tone is not accuracy.**
  - Answers vary run to run.
  - Ask for sources or uncertainty, and verify numbers with code.

## 4.2 AI Fluency: the 4D

- **Delegation:** decide what AI does and what stays with you. Delegate implementation, never judgment.
- **Description:** user voice → requirement → spec → instruction → **tests**. Tests are the most precise description. "Works, but the product is wrong" means the description failed upstream.
- **Discernment:** check against five lenses:
  1. Does it work?
  2. Is it production-ready (load, races)?
  3. Is it the right thing?
  4. Is the experience good?
  5. Is it responsible?
- **Diligence:** you own the result. "The AI wrote it" excuses nothing. AI will not raise migrations, versioning, rate limits or security unless you ask.

## 4.3 Building AI features into an application

1. **Design document before code (one page).**
   - Success criteria that can be graded.
   - For each error: retry or fail.
   - Cost and latency budget.
   - Trust boundary: what is untrusted, what is the smallest set of actions.
2. **Evals before the feature.**
   - 20–50 real cases with expected results, including edge cases and adversarial ones.
   - Grade by code first, an AI judge second (calibrated against human labels, using a different model), humans last.
   - Change one thing at a time.
   - Read per-case results: an average hides "fixed 3, broke 3".
3. **Decompose: who does what.**
   - **AI:** language work (read, summarise, draft, extract).
   - **Existing systems:** rules, calculations, database of record, sending.
   - **Humans:** judgment, exceptions, approvals.
   - **Deterministic rules stay deterministic.** Never move a business rule from code into a prompt.
4. **Simplest shape that works:** one call → fixed workflow in your code → agent, only when the path truly cannot be listed. Agents need narrow tools, budgets and stopping rules.
5. **Document processing pattern** (scan reading, extraction):
   - extract against a schema;
   - check with code (ranges, totals, lists);
   - low confidence or invalid → a **human queue** with the reason shown;
   - keep an eval set of sample documents.
6. **Human gates by stakes.**
   - Irreversible or costly actions (money, marks, results, sending) need approval **before** the action.
   - Reversible ones can be audited after.
   - Sample the rest.
   - The reviewer must see inputs, output and **why it was flagged**, or review turns into blind approval.
7. **Prompt injection.**
   - Anything others can write is a way in: documents, web pages, emails, tool results.
   - The reliable defence is **what the agent is allowed to do**: least privilege, plus gated and logged actions.
   - No prompt instruction is a security control.
8. **Send the minimum data.**
   - The context window is not a privacy boundary.
   - Send IDs, not personal details. Redact before logging.
9. **Reliability.**
   - Retry 429, 529 and 5xx with backoff and a cap.
   - Fail fast on 400, 401, 403 and 404.
   - A refusal is not an error to retry.
   - Don't stack two retry layers.
10. **Pin the model version.**
    - A model change is a release: compare against the eval baseline with a pass mark set **before** you run it.
    - Judge per segment, not on the average.
11. **Cost.**
    - The right model is the cheapest one whose output you would ship.
    - Prompt caching: stable prefix first, changing parts last.
    - Batch API for non-urgent bulk work, about half the price.
    - Budget on the real distribution, not the average.
12. **Observability from day one.**
    - Per call: model, tokens, latency, stop reason, outcome.
    - Alerts on cost and latency jumps.
    - Every incident becomes an eval case.
13. **Guardrails fail closed:** when a check cannot run, the action is blocked. Log every blocked action.

## 4.4 Hooks, CI and automation

- **CLAUDE.md is guidance; hooks are enforcement.** Put hard lines (never push to main) in a hook.
- **Approval-gate hooks** can allow, ask or deny. The agent must never be able to write the record the gate reads.
- **CI with Claude:**
  - Start with read-only jobs (review, summarise a failed build).
  - Write jobs only as pull requests behind branch protection.
  - Use short-lived, narrow tokens and no production credentials.
- **Automated review** never approves or blocks; a human approves the merge. The writing agent never approves its own work.
- **Scheduled and headless runs** (`claude -p`, cloud scheduled tasks):
  - use "don't ask" with an allow list;
  - check the result by exit code or JSON;
  - prefer automatic mode over bypass.
- **Plugins** run with your rights. Read a plugin before installing it, and keep plugins in a private marketplace for your team.

## 4.5 Team adoption and delivery

- **Measure a baseline before day 1.**
  - Examples: PR cycle time, hours per task.
  - Without one you can't show value.
- **Name a champion.**
  - They keep CLAUDE.md current (about 30 minutes a week).
  - They run short office hours and help others.
- **Expect a dip in week 1, then watch for a plateau.**
  - Weeks 2–3: plan mode and skills.
  - Weeks 3–4: more automation for well-defined tasks.
  - "Plateau is not adoption": the same old way of working with faster typing.
- **Quality after 90 days depends on the quality of the CLAUDE.md you hand over.**
- **Six failure modes, none technical:**
  1. no baseline;
  2. no champion;
  3. a use case too small to matter;
  4. stuck in supervised mode;
  5. CLAUDE.md not maintained;
  6. results not tied to a business outcome.
- **"In your own words":** every developer explains each pull request in their own words, so the team learns instead of copying.

## 4.6 Responsible AI

- **Anthropic's training stops broad harm** (weapons, hate). **Your application must enforce your own rules** (whose data, which tenant, who may approve). Claude cannot enforce a rule it was never given.
- **Walk every data path and look for risks:** user input, retrieved content, tool results, model output, logs.
- **Keep a decision log** that can rebuild any decision: inputs, output, routing and who approved. The log itself holds sensitive data, so protect it.
- **Map each regulation to its control:** obligation → control → named owner → evidence (a test, a setting, a record). Re-check on a schedule.
- **Audit third-party skills and plugins before use** (network, shell, credential access). Prefer your own, reviewed ones.

---

# Part 5 · Checklists

### Before saying "done"
- [ ] Every spec rule touched has a test named after it
- [ ] Build, tests and lint pass. Output pasted
- [ ] Diff read: nothing unrequested, no weakened tests, nothing hard-coded, no secrets, no real personal data
- [ ] Loading, empty and error states (for screens); plain-English messages
- [ ] Reviewer agent ran; Critical and Major findings fixed
- [ ] Docs updated (README "try it", decision log if a decision was made)

### Pull request
- [ ] Branch, not main
- [ ] Template filled: rules and tests, still open, after the merge, **in your own words**
- [ ] CI green
- [ ] A human approves the merge

### New AI feature
- [ ] One-page design doc: success criteria, failure handling, cost and latency budget, trust boundary
- [ ] Eval set written first; graders chosen; pass mark set before running
- [ ] AI / system / human split written down; deterministic rules kept in code
- [ ] Human gate before every irreversible action; reviewer sees the reason
- [ ] Minimum data sent; logs redacted
- [ ] Model version pinned (as a setting); retries and fallbacks; per-call logging
- [ ] Guardrails fail closed

### Asking Claude well
- Say **what**, **why**, **where** (files), and **done when** (checkable).
- Give an example of the output you want when the format matters.
- One task per request. Start a new session for a new topic.
- When it goes wrong: rewind, fix the instruction, try again. Don't argue in a long thread.
