# Specs

Working specs for the MCC Training App, split by feature area so `build-from-spec` and `spec-checker` can read one small file instead of the whole PRD.

## Source of truth
1. `PRD.md` (FR-xx IDs, section numbers cited below). `MCC_Training_App_PRD.docx` is a manual export that does not sync.
2. `CLAUDE.md` for behaviour added by later requests that the PRD does not describe: public Home / About / Contact / Register pages, open enrolment, self-registration with approval, the training index (topics and PDFs).
3. The user's explicit request.

**A spec never adds a business rule.** Where the PRD is silent or unclear, the spec says "Open question" and the answer comes from the user. Claude must not fill it in.

## Index
| File | Covers | PRD |
|---|---|---|
| `features/01-auth-users.md` | Sign-in, roles, reset, user admin, self-registration | FR-01 to FR-04 |
| `features/02-courses-sessions.md` | Courses, sessions, Drive checks, visibility | FR-05 to FR-08 |
| `features/03-playback-attendance.md` | Player, token, stream, progress, completion | FR-09 to FR-13 |
| `features/04-assignments.md` | Unlock, questions, draft, submit, snapshots | FR-14 to FR-21 |
| `features/05-evaluation-reports.md` | Scoring, history, reports, CSV, notifications | FR-22 to FR-27 |
| `features/06-public-pages-open-enrolment.md` | Home, About, Contact, Register, open enrolment | not in PRD |
| `features/07-training-index.md` | Topics, PDFs, My Training | not in PRD |
| `acceptance.md` | The nine PRD acceptance criteria, with where each is enforced and how to check | PRD 11 |
| `traceability.md` | FR → spec → code | all |
| `open-questions.md` | PRD section 14 plus new gaps, each needing the user | PRD 14 |
| `templates/feature-spec.md` | Template for a new feature | |
| `templates/change-request.md` | Template for a change to an existing rule | |

## Status words
- **Code present**: routes, tables or screens exist. This does not mean the behaviour was re-checked; use `verify` and `acceptance.md`.
- **Not in PRD**: described only by `CLAUDE.md` or a user request.
- **Open**: needs a user decision.

## Working with specs
- Start a feature from the matching file: restate it, ask the open questions, plan, build (`build-from-spec`), verify (`verify`), then check it (`spec-checker`).
- When a rule changes, change the spec file, `PRD.md` (if the user asks) and the code in the same piece of work. Rules that live in two places are listed in each spec under "Lives in two places".
- A spec is not a place for secrets, connection strings or real personal data.
