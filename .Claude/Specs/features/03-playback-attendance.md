# 03 Playback and attendance

Status: Code present. PRD 5.3, 7.1, 13.

## Requirements (from the PRD)
| ID | Requirement | Priority |
|---|---|---|
| FR-09 | Recordings play inside the app. Learners never receive a raw Drive link. | P0 |
| FR-10 | The system records watched time ranges at least every 15 seconds and on pause or exit. | P0 |
| FR-11 | A session is **Completed** when at least 90% of its unique duration has been watched (configurable). Skipping ahead does not count. | P0 |
| FR-12 | Playback resumes from the last position, on any device. | P1 |
| FR-13 | The dashboard shows each session as Not started, In progress, or Completed. | P0 |

## Protocol (one design, two sides)
- `POST /sessions/{id}/playback-token`: issues a time-limited token bound to user and session (`Video:PlaybackTokenMinutes`, default 120).
- `GET /sessions/{id}/stream`: the framework allows anonymous calls because a `<video>` element cannot send the access token; the **playback token** is the credential. The API proxies HTTP range requests from Drive through a service account (`IVideoSource`). Drive's embedded preview player is not used: it exposes no playback events.
- `PUT /sessions/{id}/progress`: the client resends every range watched on the page; the server accepts **only new seconds**, capped at **2x the time elapsed since the last accepted report (60 s maximum)**. This is why playback speed is limited to 2x.
- Completion: unique watched seconds ≥ 90% (configurable) of `DurationSeconds`. Seeking to the end does not complete a session; watching a session twice counts once.
- `LastPositionSeconds` is stored for resume on any device.

## Does not do
No capture prevention (PRD 13: cannot be fully prevented). No attention prompts unless the user asks.

## Where it lives
API: `Controllers/LearningController.cs`, `Services/Video.cs`, `Services/Security.cs`, `Services/Progress.cs`. SQL: `SessionProgress` table. Web: `pages/Player.tsx`, `pages/Courses.tsx`, `components/course.tsx`.

## Lives in two places
`Player.tsx` and the `progress` endpoint form one protocol: change both or neither. The completion threshold and the cap are settings or data, not literals in screens.

## Acceptance
PRD 11 #2, #3, #4. Also: a learner never sees a Drive URL or file ID in any response, header or page source; a token for session A does not stream session B; an expired token stops streaming.

## Open questions
- Expected users and concurrent viewers, and hosting (IIS or Azure), decide bandwidth and Drive quota risk (PRD 14 #5, #6, 7.1).
- If the administrator types a wrong `DurationSeconds`, completion is wrong; should the system read the duration from the file? Not in the PRD.
