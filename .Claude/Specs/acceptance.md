# Acceptance criteria (PRD section 11)

Use these as the "done" check. "Result" starts as **Not checked**; fill it in only after you exercised it, with the date and what you used. Use a temporary LocalDB instance and throwaway users, never the local `MCCTrainingDB`.

| # | Criterion (PRD wording) | Enforced in | How to check | Result |
|---|---|---|---|---|
| 1 | With 0 or 1 completed sessions, the assignment shows as locked and the API returns 403. | `usp_StartAttempt`, `vCourseProgress`, `CourseProgressService`, `AssignmentsController` | Enrol a test learner, complete 0 then 1 session, call `GET /courses/{id}/assignment` directly (not through the UI). Expect 403 both times. | Not checked |
| 2 | Completing a second distinct session unlocks the assignment without signing in again. | `LearningController` progress, `CourseProgressService` | Complete the second session in the same browser session; reload the course page; the assignment opens. | Not checked |
| 3 | Watching the same session twice counts as one session. | `progress` endpoint, `vCourseProgress` | Complete session 1, watch it again; progress still shows one completed session. | Not checked |
| 4 | Seeking to the end of a video does not mark it Completed. | `progress` cap (2x elapsed, 60 s max) | Open a session, seek to the end, let it finish; status is not Completed. | Not checked |
| 5 | Submitting 10 answers creates 1 submission row and 10 answer rows; a failure saves none of them as submitted. | `usp_SubmitAssignment` (one transaction) | Submit a 10-question assignment; count rows. Repeat with a forced failure (for example a missing required answer); count again. | Not checked |
| 6 | Editing a question after submission leaves the historical answer record unchanged. | Snapshots (`QuestionTextSnapshot`, `MaxMarksSnapshot`, `OptionTextSnapshot`), triggers | Edit a question's text and marks after a submit; open the old submission; text and marks are the old ones. | Not checked |
| 7 | A second submit beyond the attempt limit is rejected. | `usp_StartAttempt` (`MaxAttempts`) | With `MaxAttempts` = 1, submit, then try to start again. Expect a plain-English refusal. | Not checked |
| 8 | A learner cannot open another learner's submission. | `SubmissionsController` ownership check | As learner B, call `GET /submissions/{id}` for learner A's id. Expect 403 or 404, no data. | Not checked |
| 9 | All learner flows work on a 360 px mobile screen. | Web layout | Open dashboard, course, player, assignment and results at 360 px width; nothing is cut off or unreachable. | Not checked |

## Extra checks from the specs
- No Drive link or file ID appears in any learner response (spec 03).
- Registered users cannot sign in until approved (spec 06).
- PDF names with `..` return not found (spec 07).
- Unlock rule gives the same answer in the view and in `CourseProgressService` for the same data (spec 04).
