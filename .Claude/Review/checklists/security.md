# Security review checklist

## Access
- [ ] Every endpoint is authorised; roles match who should use it (FR-02).
- [ ] Identity comes from the token, never the request body.
- [ ] Unlock rule, enrolment, publication and attempt limit hold on the server (FR-15).
- [ ] Evaluator endpoints are closed to learners; admin endpoints to both.
- [ ] Self-registered accounts stay inactive until an administrator approves.

## Sessions and passwords
- [ ] `PasswordHasher` only; no plaintext; no password in logs or audit rows.
- [ ] Access token in memory only; refresh token is a rotating `Secure`, `SameSite=Strict` cookie.
- [ ] Refresh-token reuse revokes all sessions; `api.ts` serialises refreshes across tabs.
- [ ] Reset tokens are single-use and expire.
- [ ] Login, register, contact and reset: no account enumeration, flooding limited.

## Video and attendance
- [ ] No Drive link or file ID reaches the browser.
- [ ] `playback-token` is time-limited and bound to user and session.
- [ ] `stream` proxies range requests only for the token's session.
- [ ] `progress` accepts new seconds only, capped at 2x elapsed time (60 s maximum); no client "completed" flag is trusted.

## Input and output
- [ ] DTO annotations plus business checks; lengths bounded; CSV import sanitised.
- [ ] SQL only via EF parameters or procedures.
- [ ] File names compared with a folder listing, never joined into paths (PDF downloads).
- [ ] No `dangerouslySetInnerHTML`; emails escape user text.
- [ ] CORS and cookie flags not loosened.
- [ ] Errors do not leak SQL, paths, stack traces or internal ids.

## Secrets and personal data
- [ ] No passwords, keys, connection strings or service-account JSON in any file or report.
- [ ] Secrets are in .NET user secrets or the host environment.
- [ ] No real personal data in code, seed data, prompts, logs or screenshots.

## Integrity and supply chain
- [ ] Submitted answers stay read-only (triggers); snapshots are not rewritten.
- [ ] Configuration, status and important-data changes are audited.
- [ ] New NuGet or npm packages: needed, maintained, expected publisher, no install scripts surprises.
