# Traceability: FR → spec → code

Code locations come from the controllers and `CLAUDE.md` as they exist. "Code present" means the route or object exists, not that its behaviour was re-checked. Paths are relative to `api/MCCTraining.Api` for API and `web/src` for web.

| FR | Spec | API | Database | Web |
|---|---|---|---|---|
| FR-01 | 01 | `Controllers/AuthController.cs` (`login`, `refresh`, `logout`) | Users, Roles, UserRoles | `lib/api.ts`, `lib/auth.tsx`, `pages/Public.tsx` |
| FR-02 | 01 | `[Authorize]` on every controller; `Roles = Admin / Staff` | | `Protected` in `main.tsx` (hides only) |
| FR-03 | 01 | `AuthController` (`forgot-password`, `reset-password`) | reset token storage | `pages/Public.tsx` |
| FR-04 | 01 | `AdminUsersController` (create, update, deactivate, `import`), `AdminContentController` (`enrollments`) | Users, Enrollments | `pages/Admin.tsx` |
| FR-05 | 02 | `AdminContentController` (`courses`) | Courses | `pages/Admin.tsx`, `CourseEditor.tsx` |
| FR-06 | 02 | `AdminContentController` (`sessions`) | Sessions | `pages/CourseEditor.tsx` |
| FR-07 | 02 | `Services/Video.cs` (`IVideoSource`), `AdminContentController` | | `CourseEditor.tsx` |
| FR-08 | 02 | `LearningController` (`courses`) | Enrollments, Courses.Status | `pages/Courses.tsx` |
| FR-09 | 03 | `LearningController` (`playback-token`, `stream`), `Services/Security.cs`, `Services/Video.cs` | | `pages/Player.tsx` |
| FR-10 | 03 | `LearningController` (`progress`) | SessionProgress | `pages/Player.tsx` |
| FR-11 | 03 | `Services/Progress.cs`, `progress` | SessionProgress, `vCourseProgress` | `components/course.tsx` |
| FR-12 | 03 | `progress`, `courses/{id}` | `LastPositionSeconds` | `pages/Player.tsx` |
| FR-13 | 03 | `courses/{id}` | `vCourseProgress` | `pages/Courses.tsx`, `components/course.tsx` |
| FR-14 | 04 | `Services/Progress.cs` | `vCourseProgress`, `usp_StartAttempt`, Courses.MinSessionsRequired | `pages/Assignment.tsx` |
| FR-15 | 04 | `AssignmentsController`, `CourseProgressService` | `usp_StartAttempt` | |
| FR-16 | 04 | `AdminContentController` (`questions`), `AssignmentsController` | Questions, QuestionOptions | `pages/Assignment.tsx` |
| FR-17 | 04 | `AssignmentsController` (`draft`) | Submissions (Draft) | `pages/Assignment.tsx` |
| FR-18 | 04 | `AssignmentsController` (`submit`) | `usp_SubmitAssignment` | `pages/Assignment.tsx` |
| FR-19 | 04 | `AssignmentsController` | `trg_Submissions_Protect`, Assignments.MaxAttempts | |
| FR-20 | 04 | `Services/Submissions.cs` | SubmissionAnswers, SubmissionAnswerOptions | |
| FR-21 | 04 | | snapshot columns, `trg_SubmissionAnswers_Protect`, `trg_SubmissionAnswerOptions_Protect` | |
| FR-22 | 05 | `Services/Submissions.cs` | `usp_SubmitAssignment` | `pages/Submissions.tsx` |
| FR-23 | 05 | `SubmissionsController` (`pending`, `evaluation`) | SubmissionAnswers (marks, comment) | `pages/Submissions.tsx` (evaluate) |
| FR-24 | 05 | `SubmissionsController` (`mine`, `{id}`) | Submissions | `pages/Submissions.tsx` |
| FR-25 | 05 | `ReportsController` | `vCourseProgress`, `vSubmissionReport` | `pages/Admin.tsx` |
| FR-26 | 05 | `ReportsController` (CSV) | | `pages/Admin.tsx` |
| FR-27 | 05 | **Not confirmed**: search for a mail service before assuming | | |
| (none) | 06 | `AuthController` (`register`), `ContactController`, `LearningController` (open enrolment) | | `pages/Public.tsx` |
| (none) | 07 | `ResourcesController` | | `lib/topics.ts`, `pages/Training.tsx` |

## Keeping it true
When code moves, update this table in the same change. A requirement with an empty cell in API, Database and Web that it should have is a gap to report, not to guess.
