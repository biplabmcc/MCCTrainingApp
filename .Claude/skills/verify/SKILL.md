---
name: verify
description: Check that a change is really done. Builds the API and the web app, reads the diff, and compares it with the requirement. Use before saying a task is done, when the user says verify, check, is it done, does it build, or after any code change. Ends with Result PASS or Result FAIL.
allowed-tools: Read, Grep, Glob, Bash(git diff:*), Bash(git status:*), Bash(dotnet build:*), Bash(npm run build:*), Bash(npx tsc:*)
---

# Verify

There is no test project or linter. Verification is the two builds, the diff, and the requirement.

## Steps

1. **Scope.** Run `git status --short` and `git diff HEAD --stat`. Note which of `api/`, `web/`, `database/` changed.
2. **API build** (only if `api/` changed). Build to a temp folder so a running API does not matter:
   `dotnet build api\MCCTraining.Api --nologo -v q -o %TEMP%\mcc-verify-api`
   If you want the normal output folder, stop the API first; it locks `bin`.
3. **Web build** (only if `web/` changed): `cd web; npm run build` (type-check plus production build).
4. **Read the diff** with `git diff HEAD` (and new files). Check each item:
   - Server validates; the screen only helps the user.
   - Changes to configuration, status or important data are audited.
   - User messages are plain English: what went wrong and how to fix it. No status codes or stack text.
   - New values that users see or rules use are in settings or data, with only a safe default in code.
   - No secrets, keys, passwords or real personal data in files, seed data or prompts.
   - Records referenced by submissions are deactivated or archived, never deleted.
5. **Cross-file rules** (check whichever applies):
   - Schema: `MCCTrainingDB.sql`, `Data/Entities.cs`, `Data/AppDbContext.cs` changed together; a manual `ALTER` exists for existing databases; tables with triggers have `HasTrigger`.
   - New error number 51xxx has a mapping in `Services/Common.cs`.
   - Unlock rule changed in both `vCourseProgress` and `CourseProgressService`.
   - Topic slugs match in `web/src/lib/topics.ts` and `ResourcesController`.
   - All web API calls go through `web/src/lib/api.ts`.
6. **Requirement.** Re-read the FR-xx in `PRD.md` or the user's request. Name each acceptance point and say whether the diff meets it. A point you could not check is "not checked", not "passed".
7. If the change is visible in the app, say how to exercise it (route, role, data) or exercise it if the app is running. Never use the local `MCCTrainingDB` for throwaway data; use a temporary LocalDB instance.

## Output

```
Built: API <ok/failed/not needed> · Web <ok/failed/not needed>
Requirement: <FR-xx or request> — <point: met / not met / not checked>
Diff review: <findings with file:line, or "none">
Open: <what is still undone or unverified>
Result: PASS | FAIL
```

`PASS` only when every build that applies succeeded, the diff review found nothing critical, and every requirement point is met. Paste the first lines of any build error under `FAIL`.
