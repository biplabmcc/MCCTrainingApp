# API review checklist (`api/MCCTraining.Api`)

## Endpoints
- [ ] `[Authorize]` (or a deliberate `[AllowAnonymous]`) and the right role on every action (FR-02).
- [ ] User identity from `User.UserId()`, never from the body or query.
- [ ] Learners reach only their own submissions, progress and drafts.
- [ ] Input is a DTO record with annotations; entities are never bound directly.
- [ ] Rules that matter are checked in code or a procedure: status, lengths, enrolment, unlock rule (FR-14, FR-15), attempt limit (FR-19).
- [ ] Route and verb are consistent with neighbours (`api/v1/...`).

## Errors and messages
- [ ] `ApiException(status, "plain English message")`; no internal ids, SQL or stack text.
- [ ] New SQL error numbers are mapped in `ErrorHandler`.
- [ ] Unexpected errors return a generic message, details only in logs.

## Data
- [ ] Writes that touch more than one table use a transaction (see `SaveNew`).
- [ ] `audit.Add(...)` for configuration, status and important data changes.
- [ ] No hard delete of referenced records; `IsActive` or archive.
- [ ] Reads use `AsNoTracking()` and select only what is needed; no N+1 loops over `db`.
- [ ] `CancellationToken` passed to I/O.

## Auth, video, config
- [ ] Passwords only via `PasswordHasher`; tokens and passwords never logged.
- [ ] Refresh tokens rotate; reuse revokes all sessions.
- [ ] Learners never receive a Drive link or file ID; `playback-token` is time-limited and bound to user and session; `stream` proxies ranges.
- [ ] `progress` accepts only new seconds, capped at 2x elapsed time (60 s maximum).
- [ ] New settings live in `appsettings.json` with a safe default; secrets in user secrets; `Video:LocalFolder` only in Development.
- [ ] `Training:OpenEnrollment` behaviour not broken (enrolment rows are still what checks use).

## Code quality
- [ ] Nullable warnings not suppressed to hide a bug.
- [ ] No dead code, commented-out blocks or TODOs without an owner.
- [ ] Naming and layout follow the surrounding controllers and services.
