# 05 Evaluation, history and reports

Status: Code present for FR-22 to FR-26. FR-27 (email notifications): check before assuming. PRD 5.5.

## Requirements (from the PRD)
| ID | Requirement | Priority |
|---|---|---|
| FR-22 | Choice questions are scored automatically. | P1 |
| FR-23 | Evaluators score text answers and add comments. | P1 |
| FR-24 | Learners can view past submissions, scores, and feedback. | P0 |
| FR-25 | Administrators see progress and submission reports filtered by course, user, date, and status. | P1 |
| FR-26 | Reports export to CSV. | P1 |
| FR-27 | Email notifications for enrolment, assignment unlock, and published results. | P2 |

## Behaviour
- Submission status: Draft, Submitted, Evaluated. Choice scoring happens at submit (`usp_SubmitAssignment`).
- Evaluator and Administrator: pending queue (`GET /submissions/pending`), score and comment (`PUT /submissions/{id}/evaluation`). Evaluation columns stay writable after submit while answers stay read-only.
- Learners: `GET /submissions/mine`, `GET /submissions/{id}` (owner, Evaluator, Admin only).
- Reports: `GET /admin/reports/progress`, `/admin/reports/submissions`, filters course, user, date, status, CSV export (`vSubmissionReport`).
- Evaluator and administrator changes are audited (PRD 10 privacy).
- Messages from the Contact form are visible to administrators (`GET /admin/messages`); see spec 06.

## Where it lives
API: `Controllers/SubmissionsController.cs`, `ReportsController.cs`, `Services/Submissions.cs`. SQL: `vSubmissionReport`. Web: `pages/Submissions.tsx`, `pages/Admin.tsx`.

## Lives in two places
Marks: `MaxMarksSnapshot` is the source for historical scores; never recompute from the live question. A score entered by an evaluator cannot exceed the snapshot maximum (confirm in code before relying on this).

## Acceptance
PRD 11 #8 (another learner's submission cannot be opened). Reports respect filters; CSV opens correctly with non-Latin text (`NVARCHAR`); evaluators see only what their role allows.

## Open questions
- Should answers be scored or only recorded? Currently scored (PRD 14 #3).
- When is a result "published" to the learner: at evaluation, or by a separate action? The flow says "Publish result"; the data model has no flag.
- Email notifications (FR-27, P2): is a mail server available, and who is the sender? Do not add one without the user's decision.
- Submission retention period (PRD 14 #8).
