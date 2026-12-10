# General review checklist (every change)

## Scope
- [ ] The change does what the requirement (FR-xx or the user's request) says, and only that.
- [ ] No invented business rule. Unclear or silent PRD points were asked, not guessed.
- [ ] No unrelated edits, renames or reformatting in the diff.
- [ ] No new package unless needed, named and trusted.

## Rules from CLAUDE.md
- [ ] Values users see or rules use are in settings or data, with a safe default in code.
- [ ] The server validates; the screen only helps the user.
- [ ] Changes to configuration, status or important data are audited.
- [ ] User messages are plain English: what went wrong and how to fix it. No technical errors.
- [ ] No real personal data in code, seed data, prompts or reports.
- [ ] No secrets in files. `appsettings.json` has no passwords or keys.
- [ ] Records referenced by submissions are deactivated or archived, never deleted.

## Rules that live in two places
- [ ] Schema: SQL script + `Entities.cs` + `AppDbContext.cs` + manual ALTER.
- [ ] New error 51xxx: mapped in `Services/Common.cs`.
- [ ] Unlock rule: `vCourseProgress` and `CourseProgressService`.
- [ ] Topic slugs: `web/src/lib/topics.ts` and `ResourcesController`.
- [ ] Player and `progress` endpoint changed together (2x cap, 60 s maximum).

## Evidence
- [ ] `dotnet build` passed (API stopped first) if `api/` changed.
- [ ] `npm run build` passed if `web/` changed.
- [ ] The change was exercised in the running app, or "not exercised" is stated.
- [ ] No throwaway data in the local `MCCTrainingDB`; a temporary LocalDB instance was used.
- [ ] The diff was read, not just the summary.
