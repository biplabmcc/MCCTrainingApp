# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Internal staff training app: staff watch recorded sessions stored in Google Drive, complete at least two sessions of a course, then submit that course's single assignment, if an administrator has allocated it to them. `PRD.md` holds the requirements (FR-xx IDs); `MCC_Training_App_PRD.docx` is a manual export of it and does not sync. Later user requests added public Home / About / Contact / Register pages, open enrolment, a home page noticeboard and training calendar, assignment allocation and a My assignments page, which the PRD does not describe.

- `database/MCCTrainingDB.sql`: SQL Server schema (2019+)
- `api/MCCTraining.Api`: ASP.NET Core Web API, .NET 10
- `web`: React 19, TypeScript, Tailwind 4, Vite

Setup, Google Drive configuration and publishing steps are in `api/README.md` and `web/README.md`.

## Commands

```powershell
# API (http://localhost:5080; /health, /openapi/v1.json in Development)
cd api\MCCTraining.Api
dotnet build
dotnet run

# Web (http://localhost:5173, proxies /api to port 5080)
cd web
npm install
npm run dev
npm run build      # type-check (tsc --noEmit) + production build

# New database only; the script refuses to run if tables already exist
sqlcmd -S localhost -E -I -b -i database\MCCTrainingDB.sql
```

There is no test project, test runner or linter in the repository. Verify changes with `dotnet build`, `npm run build`, and by exercising the running app. For throwaway data, use a temporary LocalDB instance and not the local `MCCTrainingDB`.

A running API locks its build output, so stop it before `dotnet build`, or build to another folder with `-o $env:TEMP\mcc-verify-api`.

Local secrets (`ConnectionStrings:Default`, `Jwt:Key`, `Seed:*`) are in .NET user secrets. `appsettings.json` must stay free of passwords and keys.

Without Google credentials, set `Video:LocalFolder` (Development only): a session with file ID `abc` plays `<folder>\abc.mp4`.

## Git and GitHub

- The GitHub repo (`biplabmcc/MCCTrainingApp`) is public. Check what a commit contains before pushing it.
- It uses SHA-256 object hashes. A SHA-1 local repo cannot fetch from or push to it, so check with `git rev-parse --show-object-format`. If it says `sha1`, do GitHub work in a fresh clone.
- In a SHA-256 clone the API needs `<EnableSourceControlManagerQueries>false</EnableSourceControlManagerQueries>` in `MCCTraining.Api.csproj`, or SourceLink fails the build.
- Never commit `TrainingResources/` (large videos and PDFs), `dist/` or `publish/`.

## Working rules

- Build from `PRD.md` or an explicit request. If it is unclear or silent, ask; never invent a business rule.
- Plan first for any change touching more than one file, and show the plan.
- Before saying a task is done, run the build for what changed, report the result and read the diff.
- Put new values that users see or rules use in settings or data, with only a safe default in code.
- Validate on the server; the screen only helps the user.
- Audit every change to configuration, status or important data.
- User messages are plain English: what went wrong and how to fix it. No technical errors.
- No real personal data in code, seed data or prompts.
- Ask before anything that cannot be undone or that touches shared systems (databases, deployments, emails).

When compacting, keep: the requirement being built, open questions, failing builds with their errors and files changed so far.

When setting up skills, agents or hooks, or building an AI feature, read `docs/academy-playbook.md`.

## Architecture

### The SQL script owns the schema
There are no EF migrations. A schema change means editing `MCCTrainingDB.sql`, `Data/Entities.cs` and `Data/AppDbContext.cs` together, plus a manual `ALTER` for databases that already exist, saved as `database/alter-<yyyy-mm-dd>-<topic>.sql` and safe to run twice.

Business rules are split between SQL and C#:
- `usp_StartAttempt` enforces publication, enrolment, allocation, the unlock rule and the attempt limit.
- `usp_SubmitAssignment` re-checks allocation and the unlock rule, validates required answers, snapshots question and option text, auto-scores choice questions and submits in one transaction.
- Triggers make submitted answers read-only while still allowing evaluation columns to change. Tables with triggers must be declared with `HasTrigger` in `AppDbContext`, or EF saves fail.
- Custom errors 51001–51024 are mapped to HTTP statuses in `Services/Common.cs` (`ErrorHandler`). Add a mapping for any new number, otherwise it returns 500.

The unlock rule also appears in `vCourseProgress` (used by the procedures) and in `CourseProgressService` (used by the API). Change both.

Records referenced by submissions are deactivated or archived, never deleted.

### Assignment allocation
A learner can see, save and submit an assignment only with an active `AssignmentAllocations` row, and the two-session unlock rule still applies. Administrators allocate published assignments under Admin → Allocate assignments (`AllocationsController`), which lists active accounts with the Learner role (without open enrolment, only those enrolled in the course). Allocating also enrols the learner if needed. An allocation can be withdrawn until the learner submits; it is set inactive, never deleted, and any draft is kept but hidden. Circulation is in the app only, with no email. My assignments (`GET /api/v1/assignments`) shows allocated assignments, even for courses not yet started, plus started courses with none allocated.

### Video and attendance
The browser never gets a Drive link. `playback-token` issues a time-limited, user- and session-bound token; `stream` proxies range requests from Drive through a service account (`IVideoSource` in `Services/Video.cs`). Drive's embedded player is not used because it exposes no playback events.

`web/src/pages/Player.tsx` and the `progress` endpoint form one protocol: the client resends every range watched on the page, and the server accepts only new seconds, capped at 2x the time elapsed since the last accepted report (60 s maximum). The cap is why playback speed is limited to 2x. Completion depends on the `DurationSeconds` an administrator typed in.

### Auth
ASP.NET Core `PasswordHasher` and custom JWTs over the script's own tables, not the Identity framework. Access tokens live in memory in the SPA; the refresh token is a rotating `Secure`, `SameSite=Strict` cookie. Reusing a refresh token revokes all of that user's sessions, so `web/src/lib/api.ts` serialises refreshes across tabs. All API calls should go through that module.

The cookie requires the SPA and API to share an origin: the Vite proxy in development, and the API serving the built SPA from `wwwroot` in production.

Self-registered accounts are inactive until an administrator approves them.

Administrator cannot be combined with another role (`AdminUsersController`). Administrators have no My learning, My assignments or My results pages.

### Training index
The home page lists fixed topics from `web/src/lib/topics.ts`, each with PDF and Video. A course appears under a topic when its title starts with one of the topic's prefixes. PDFs come, through the service account, from the topic's own Drive folder `Resources:DriveFolders:<slug>`, else its subfolder of `Resources:DriveFolderId`, else `{Resources:Folder}\<topic folder>\PDF`; the folder names are hard-coded in `ResourcesController` under the same slugs. My Training shows only started courses, marked Completed once the assignment is submitted.

### Noticeboard
`GET /api/v1/notices` is anonymous and feeds the box at the top right of the home page, so notices are public: no personal or internal information. It returns active notices, newest first, up to `Noticeboard:MaxItems` (default 10). Administrators add, edit and hide them under Admin → Notices (`NoticesController`); notices are hidden, not deleted.

### Training calendar
The calendar beside the noticeboard marks training events from `GET /api/v1/events`, which is anonymous, so no personal details or meeting links. It returns active events dated today or later, up to `Calendar:MaxEvents` (default 100). "Today" is the date in `Calendar:TimeZone` (for example `Asia/Kolkata`), or the server clock when empty. Administrators add, edit and hide them under Admin → Events (`EventsController`).

### Course access
With `Training:OpenEnrollment` (default `true`), `LearningController` enrols the caller in every published course when they load courses. Enrolment rows are still what every other check uses, and removing one is not lasting in this mode.
