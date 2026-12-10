---
name: security-review
description: Review pending changes for security problems specific to this app - authorization, video access, attendance tampering, token handling, input validation, secrets and personal data. Use when the user says security review, is this safe, check auth, review before release, or after changing auth, video, submissions, uploads or admin features.
allowed-tools: Read, Grep, Glob, Bash(git diff:*), Bash(git status:*), Bash(git log:*)
---

# Security review (read-only)

Look at `git diff HEAD` and new files. Report findings; do not edit unless asked. Ask first before anything that touches shared systems.

## Check each area that the diff touches

**Authorization (FR-02, FR-15)**
- Every controller/action has `[Authorize]` or a deliberate `[AllowAnonymous]`; role checks match who should use it.
- Learners can only read or write their own submissions, progress and drafts. Identity comes from `User.UserId()` (JWT `sub`), never from the body or query.
- Unlock rule, attempt limit, enrolment and publication are enforced on the server (`usp_StartAttempt`, `CourseProgressService`), not only by hiding buttons.
- Evaluator endpoints cannot be reached by learners; admin by neither.

**Video and attendance (FR-09, FR-10, FR-11)**
- The browser never gets a Drive URL or file ID. `playback-token` is time-limited and bound to user and session; `stream` proxies range requests through the service account.
- `progress` accepts only new seconds, capped at 2x elapsed time (60 s max). Nothing trusts a client "completed" flag.
- Path or ID parameters are not joined into file paths (see how `ResourcesController` compares names with the folder listing).

**Auth and sessions**
- Passwords hashed with `PasswordHasher`; no plaintext, no logging of credentials.
- Access token in memory only; refresh token is a rotating `Secure`, `SameSite=Strict` cookie. Reuse of a refresh token revokes all that user's sessions. No tokens in `localStorage`, URLs or logs.
- Self-registered accounts are inactive until an administrator approves. Registration, login, contact and password reset cannot enumerate accounts or be flooded.
- Reset tokens are single-use and expire.

**Input and output**
- DTOs validated with annotations plus business checks; lengths bounded; CSV import sanitised.
- SQL only through EF parameters or stored procedures; no string-built SQL.
- No `dangerouslySetInnerHTML`; user text rendered as text. CORS and cookies not loosened.
- Error responses are plain English with no stack traces, SQL text or internal ids.

**Secrets and personal data**
- Nothing in `appsettings.json`, code, seed data or prompts: passwords, keys, connection strings, service-account JSON, real emails or names. Secrets live in .NET user secrets (`ConnectionStrings:Default`, `Jwt:Key`, `Seed:*`) or the host environment.
- Logs and audit rows contain no passwords, tokens or answer text beyond what is needed.

**Integrity**
- Submitted answers stay read-only (triggers). Snapshots are not rewritten. Records referenced by submissions are deactivated, never deleted.
- Changes to configuration, status and important data are audited.

**Dependencies**
- New NuGet/npm packages are named, needed, maintained and from the expected publisher.

## Output
```
Critical (file:line - problem - how it could be abused - fix)
Important
Minor
Checked and fine: <areas>
Not checked: <areas and why>
```
Be specific; if nothing is wrong in an area, say so rather than inventing findings.
