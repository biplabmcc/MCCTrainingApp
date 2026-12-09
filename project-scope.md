# Project Scope: MCC Training Application

| Field | Value |
|---|---|
| Version | 1.0 (Draft) |
| Date | 7 December 2026 |
| Project owner | TBD |
| Approvers | TBD |
| Detailed requirements | `PRD.md` |

## 1. Purpose

Give in-house staff one place to attend recorded training sessions held in the company's Google Drive, take an assignment for each course, and keep a scored record of every answer.

## 2. Objectives

- Staff can watch recorded sessions on desktop or mobile.
- An assignment opens only after at least two sessions of the course are completed.
- Answers and marks are stored per question in MS SQL Server.
- Administrators can see progress and results.

## 3. Users

| Role | Responsibilities |
|---|---|
| Learner (staff) | Register, watch sessions, submit assignments, view results |
| Evaluator | Score written answers and give feedback |
| Administrator | Approve accounts; manage users, courses, sessions, questions; view reports and messages |

## 4. In scope

| Area | Included |
|---|---|
| Public pages | Home, About Us, Contact Us, Login, Register, password reset |
| Accounts | Administrator approval of self-registration, roles, bulk CSV import |
| Courses | Course and session management; all published courses open to all staff by default |
| Attendance | In-app video playback, progress tracking, resume |
| Assignments | One per course; single choice, multiple choice, short and long text; draft autosave; attempt limit |
| Scoring | Automatic for choice questions, manual for text answers; pass marks |
| Reporting | Progress and submission reports with CSV export |
| Platform | Responsive single-page web application |

## 5. Out of scope

- Live or scheduled sessions
- Uploading videos through the application
- Certificates, discussion forums and payments
- Native mobile apps and offline viewing
- Proctoring or proof that a viewer was attentive
- Google sign-in and email notifications (may be added later)
- Automatic checks for moved or deleted Drive files

## 6. Technology

| Layer | Choice |
|---|---|
| Frontend | React 19, TypeScript, Tailwind CSS 4, Vite |
| Backend | ASP.NET Core Web API (.NET 10) |
| Database | MS SQL Server 2019 or later |
| Video | Google Drive API with a service account (see section 10) |

## 7. Deliverables and status

| Deliverable | Status |
|---|---|
| Product requirements (`PRD.md` and Word copy) | Drafted, awaiting approval |
| Database script | Done; applied to the local SQL Server |
| Web API | Built; tested on a temporary database |
| Web application | Built; main journeys tested in Chrome |
| Google Drive connection | **Not started**; no real recording has been played |
| Course content (courses, sessions, questions) | Not started |
| Automated test project | Not started |
| Load, security and accessibility testing | Not started |
| User acceptance testing | Not started |
| Production deployment | Not started |

## 8. Remaining milestones

| # | Milestone | Done when |
|---|---|---|
| 1 | Connect Google Drive | A real recording plays, seeks and records progress |
| 2 | Load content | At least one course is published with two sessions and an assignment |
| 3 | Prepare for production | HTTPS hosting, dedicated database login, email server, company domain restriction, backups |
| 4 | Test | Load, security, accessibility and browser checks pass |
| 5 | User acceptance | A pilot group completes a course and signs off |
| 6 | Go live | Staff accounts are active and support is assigned |

Dates are to be agreed.

## 9. Acceptance criteria

1. The assignment is locked until two different sessions are completed.
2. Skipping to the end of a video does not complete a session.
3. Every submitted answer is stored with its question wording and marks.
4. Later edits to a question do not change past records.
5. Staff can see only their own results.
6. Staff journeys work on a mobile screen.
7. Video playback holds up at the expected number of concurrent viewers.

## 10. Dependencies and open decision

**Google Drive access (blocks milestone 1).**

| Option | How it works | Trade-off |
|---|---|---|
| A. Service account (built, recommended) | The application reads recordings and streams them to staff | Needs a Google Cloud service account; video traffic passes through the server |
| B. Staff Google accounts (not built) | Staff are given Drive access and watch in Drive's embedded player | Viewing cannot be tracked, so completion would be self-declared |

Other dependencies: a Windows or Azure host with an HTTPS certificate, an SMTP server for password reset, and course material from the training team.

## 11. Assumptions

- Users are company staff only.
- A session is completed at 90% watched (configurable per course).
- Up to 500 users and 100 concurrent viewers. **To be confirmed.**
- Recordings are MP4 files that browsers can play.

## 12. Risks

| Risk | Response |
|---|---|
| Server bandwidth or Drive quota limits playback | Load test early; move video to dedicated storage if needed |
| Videos left playing unattended | Accepted for this version |
| Weak or over-privileged database login | Replace with a least-privilege account before go-live |
| No version control, so changes can be lost | Put the project in a Git repository |

## 13. Change control

Changes to sections 4 or 5 need the project owner's approval and an update to this document and the PRD.

## 14. Sign-off

| Name | Role | Signature | Date |
|---|---|---|---|
| | Project owner | | |
| | Training lead | | |
| | IT lead | | |
