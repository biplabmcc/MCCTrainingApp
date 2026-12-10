# 02 Courses and sessions

Status: Code present. PRD 5.2, 8.

## Requirements (from the PRD)
| ID | Requirement | Priority |
|---|---|---|
| FR-05 | Administrators can create, edit, publish, and archive courses. | P0 |
| FR-06 | Administrators can add ordered sessions with title, description, Drive file ID, and duration. | P0 |
| FR-07 | On save, the system checks that the Drive file exists, is a video, and is accessible. | P1 |
| FR-08 | Learners see only published courses in which they are enrolled. | P0 |

## Behaviour
- Course statuses: Draft, Published, Archived. Courses are created as Draft, sessions added, then published. A published course needs at least `MinSessionsRequired` active sessions.
- `MinSessionsRequired` defaults to 2 and is never below 2 (database check).
- Archive instead of delete (`DELETE /admin/courses/{id}` sets Archived). Sessions are deactivated, not removed.
- Session fields: title, description, Drive file ID (or link), `DurationSeconds`, `SortOrder`, `IsActive`. The administrator types the duration; completion depends on it (see spec 03).
- Saving a session validates the Drive file through `IVideoSource` (exists, is a video, accessible). When Google credentials are not set, Development can use `Video:LocalFolder`.
- Learners see only Published courses where they are enrolled (`GET /courses`, `/courses/{id}`). Learner responses contain no Drive IDs.
- Every create, update, archive and enrol is audited.

## Where it lives
API: `Controllers/AdminContentController.cs` (courses, sessions), `LearningController.cs`, `Services/Video.cs`. Web: `pages/CourseEditor.tsx`, `pages/Admin.tsx`, `pages/Courses.tsx`, `components/course.tsx`.

## Lives in two places
Course appears under a topic by title prefix (spec 07). Enrolment rows are what every check uses, even with open enrolment (spec 06).

## Acceptance
- A Draft or Archived course never appears for a learner. An unenrolled learner gets no course data.
- A session with a bad Drive ID is rejected with a plain-English message.
- A published course cannot drop below the required number of active sessions.

## Open questions
- Scheduled re-validation of Drive files (PRD 13, "scheduled validation job") is mentioned in risks only; is it wanted?
- Can a Published course's sessions be reordered or removed once learners have progress? The PRD is silent.
