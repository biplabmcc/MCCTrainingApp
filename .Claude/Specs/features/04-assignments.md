# 04 Assignments

Status: Code present. PRD 5.4, 8, 11.

## Requirements (from the PRD)
| ID | Requirement | Priority |
|---|---|---|
| FR-14 | The assignment stays locked until the learner completes at least **two distinct sessions** of the course. The minimum is configurable and never below 2. | P0 |
| FR-15 | The API enforces the unlock rule. Hiding the button in the UI is not sufficient. | P0 |
| FR-16 | Question types: single choice, multiple choice, short text, long text. | P0 |
| FR-17 | Answers autosave as a draft. | P1 |
| FR-18 | All required questions must be answered before submission. | P0 |
| FR-19 | A submitted attempt is read-only. One attempt is allowed by default; an administrator can grant more. | P0 |
| FR-20 | Each question's answer is stored as its own row, with a snapshot of the question text and maximum marks. | P0 |
| FR-21 | Later edits to a question never change historical records. | P0 |

## Behaviour
- One assignment per course (PRD 14 assumption). Course `MinSessionsRequired` (default 2, never below 2) sets the unlock.
- `GET /courses/{id}/assignment`: 403 while locked; returns questions **without answer keys**.
- `PUT /assignments/{id}/draft`: autosave. `POST /assignments/{id}/submit`: final, one transaction.
- `usp_StartAttempt` enforces publication, enrolment, the unlock rule and the attempt limit. `usp_SubmitAssignment` validates required answers, snapshots question and option text, auto-scores choice questions and submits in one transaction.
- Submitted attempt is read-only through triggers; evaluation columns may still change. A failed submit saves nothing as submitted.
- `MaxAttempts` default 1; an administrator can allow more.
- Question types: `SingleChoice`, `MultipleChoice`, `ShortText`, `LongText`. Each answer is one `SubmissionAnswers` row with `QuestionTextSnapshot` and `MaxMarksSnapshot`; choices in `SubmissionAnswerOptions` with `OptionTextSnapshot`.
- Questions and assignments are deactivated or archived, never deleted when submissions reference them.

## Where it lives
SQL: `usp_StartAttempt`, `usp_SubmitAssignment`, `vCourseProgress`, the three `trg_*_Protect` triggers. API: `Controllers/AssignmentsController.cs`, `AdminContentController.cs`, `Services/Submissions.cs`, `Services/Progress.cs`. Web: `pages/Assignment.tsx`, `pages/Submissions.tsx`.

## Lives in two places
- **Unlock rule:** `vCourseProgress` (used by procedures) **and** `CourseProgressService`. Change both.
- Tables with triggers need `HasTrigger` in `AppDbContext`.
- New error numbers (51001 to 51023 in use) need a mapping in `Services/Common.cs`.

## Acceptance
PRD 11 #1, #2, #5, #6, #7. Also: a learner's own assignment response never includes `IsCorrect`; a required question left empty blocks submit with a plain-English message that names the question.

## Open questions
- Assignment per course, or one after every pair of sessions? Currently per course (PRD 14 #2).
- Are retakes allowed, and who grants them? (PRD 14 #4)
- Pass marks: `PassMarks` exists; what happens on fail is not in the PRD.
