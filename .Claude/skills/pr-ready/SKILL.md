---
name: pr-ready
description: Get the current work ready for review - branch, verify, commit, push and open a pull request. Use when the user says pr ready, open a PR, prepare for review, commit and push.
disable-model-invocation: true
---

# PR ready

Only runs when the user types it. Pushing and opening a PR touch a shared system, so confirm each outward step.

1. **Branch.** `git rev-parse --abbrev-ref HEAD`. If on `main`/`master`, create a branch first (`feature/<short-topic>` or `fix/<short-topic>`). Never push to main (a hook blocks it).
2. **Verify.** Run the `verify` skill. Stop and report if the result is FAIL.
3. **Review the diff.** `git status` and `git diff`. Make sure no secrets, `.env*`, service-account files, `TrainingResources/`, `bin/`, `obj/`, `dist/` or `.claude/hooks/logs/` are staged. `appsettings.json` must contain no passwords or keys.
4. **Commit.** Stage named files, not `git add -A`. Message: imperative summary under 72 characters, a body that says why, and the requirement (for example `FR-14`). Do not use `--no-verify`. End the message with the attribution line from the session instructions when one is given.
5. **Ask**, then push the branch: `git push -u origin <branch>`.
6. **PR** with `gh pr create`. Body sections:
   - What this does
   - Requirement (FR-xx) and how it was checked
   - Database changes: ALTER script needed? (name it) / none
   - Still open
   - Verification: API build, web build, what was exercised
   - After the merge (run the ALTER, set settings, create folders)
   End with the PR attribution line given in the session instructions, when there is one.
7. Give the user the PR link. Never merge it; a person approves and merges.
