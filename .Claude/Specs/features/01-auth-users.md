# 01 Authentication and users

Status: Code present. PRD 5.1, 3, 7, 10 (security, privacy).

## Requirements (from the PRD)
| ID | Requirement | Priority |
|---|---|---|
| FR-01 | Users sign in with email and password. Google sign-in is optional. | P0 |
| FR-02 | The API enforces role-based authorization on every endpoint. | P0 |
| FR-03 | Users can reset a forgotten password by email. | P1 |
| FR-04 | Administrators can create, deactivate, bulk import (CSV), and enrol users. | P1 |

## Roles (PRD 3)
Learner (view assigned courses, watch, submit, own history) · Evaluator (view submissions, score, comment) · Administrator (all of that plus users, courses, sessions, questions, reports).

## Behaviour
- Sign-in with email and password. Short-lived JWT access token kept in memory by the SPA; refresh token in a rotating `Secure`, `SameSite=Strict` cookie (`/auth/login`, `/auth/refresh`, `/auth/logout`).
- Reusing a refresh token revokes all of that user's sessions. `web/src/lib/api.ts` serialises refreshes across tabs.
- Password reset by email (`/auth/forgot-password`, `/auth/reset-password`).
- Auth endpoints are rate limited (`auth` limiter), also used by register and contact.
- Admin user management: create, update, deactivate, CSV import (`/admin/users`, `/admin/users/import`, 1 MB limit). Deactivate, never delete.
- Self-registration (`/auth/register`): accounts start **inactive** until an administrator approves. (Not in the PRD; from `CLAUDE.md`.)
- Every administrator change to users is audited.

## Does not do (PRD)
Google sign-in is optional and not required. The PRD names ASP.NET Core Identity; the code uses `PasswordHasher` and its own tables instead (`CLAUDE.md`). Treat `CLAUDE.md` as the current state.

## Where it lives
API: `Controllers/AuthController.cs`, `AdminUsersController.cs`, `Services/Security.cs`. Web: `web/src/lib/api.ts`, `lib/auth.tsx`, `pages/Account.tsx`, `pages/Public.tsx` (login, register, reset), `pages/Admin.tsx`.

## Lives in two places
None. Roles are enforced on the API; `Protected` routes in `web/src/main.tsx` only hide pages.

## Acceptance
- A user without the role gets 403 from the API even with the page URL (PRD 11 #8 for submissions).
- Login, register, forgot and reset cannot be used to learn whether an email exists, and are rate limited.
- Self-registered user cannot sign in until approved.

## Open questions
- Internal Google Workspace users or external participants? Google sign-in wanted? (PRD 14 #1)
- Password rules and reset-token lifetime are not in the PRD; confirm before changing.
- Who receives and handles the approval of self-registered users? (not in PRD)
