# 06 Public pages and open enrolment

Status: **Not in PRD.** Added by later user requests; source is `CLAUDE.md`. Code present.

## Behaviour
- Public pages with no sign-in: Home, About, Contact, Register (and Login, Forgot password, Reset password).
- **Register** (`POST /auth/register`): creates an account that stays **inactive until an administrator approves it**. Rate limited with the `auth` limiter.
- **Contact** (`POST /contact`, anonymous, rate limited): stores a message that administrators read (`GET /admin/messages`).
- **Open enrolment** (`Training:OpenEnrollment`, default `true`): when a signed-in user loads their courses, `LearningController` enrols them in **every published course**. When `false`, only administrators enrol users (`/admin/enrollments`).
- Enrolment rows remain what every other check uses. In open mode, removing an enrolment is not lasting; it returns on the next load.

## Where it lives
API: `Controllers/AuthController.cs`, `ContactController.cs`, `LearningController.cs` (open enrolment near the courses endpoint), `appsettings.json` (`Training:OpenEnrollment`). Web: `pages/Public.tsx`, `components/Layout.tsx`, `web/src/main.tsx`.

## Lives in two places
The setting is read on the server only. The About and Home text is content in `Public.tsx`; changes to wording are not business rules.

## Acceptance (to confirm with the user)
- A visitor can open Home, About, Contact and Register without signing in, and nothing private is shown.
- A registered user cannot sign in until approved, and the message tells them so in plain English.
- With `OpenEnrollment=false`, a new user sees no courses until enrolled.
- Contact and Register cannot be flooded (rate limit) and show friendly errors.

## Open questions
- Is open enrolment the intended long-term behaviour, or temporary? Admins cannot remove enrolments lastingly while it is on.
- Does a contact message trigger an email, or is it only stored? Do not add email without the user's decision.
- Who approves registrations, and how is the user told? Wording of the approval message is not specified.
- Is Google Workspace domain restriction wanted for Register? (PRD 14 #1)
