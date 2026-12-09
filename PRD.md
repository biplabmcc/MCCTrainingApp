# Product Requirements Document: MCC Training Application

| Field | Value |
|---|---|
| Version | 1.0 (Draft) |
| Date | 7 December 2026 |
| Status | For review |
| Product owner | TBD |
| Approvers | TBD |

## 1. Overview

The MCC Training Application is a responsive single-page web application (SPA). Users watch recorded training sessions stored in Google Drive. After completing at least two sessions of a course, they submit an assignment. The system stores the answer to every question in Microsoft SQL Server for future reference.

### 1.1 Problem statement
Recorded sessions shared as Drive files give no reliable record of who watched them, no link between viewing and assessment, and no structured history of answers.

### 1.2 Goals
- Provide one place to find and watch recorded sessions.
- Enforce the two-session minimum before an assignment can be submitted.
- Keep a permanent, question-level record of every submission.
- Give administrators visibility into progress and results.

### 1.3 Success metrics
| Metric | Target |
|---|---|
| Enrolled users completing at least 2 sessions | 80% within 30 days of enrolment |
| Eligible users submitting the assignment | 90% |
| Submitted answers persisted without loss | 100% |
| Video start time on broadband (p95) | Under 3 seconds |

## 2. Scope

### 2.1 In scope (v1)
- Sign-in and role-based access
- Course, session, and question management
- Playback of Google Drive recordings with progress tracking
- Assignment unlock, draft, submission, evaluation, and history
- Admin reports with CSV export

### 2.2 Out of scope (v1)
Live sessions, uploading videos through the app, certificates, discussion forums, payments, native mobile apps, offline viewing, and proctoring.

## 3. Users and roles

| Role | Description | Key permissions |
|---|---|---|
| Learner | Attends sessions and submits assignments | View assigned courses, watch, submit, view own history |
| Evaluator | Reviews descriptive answers | View submissions, score, comment |
| Administrator | Runs the training programme | All of the above, plus manage users, courses, sessions, questions, reports |

## 4. Key user flows

**Learner:** Sign in → Dashboard → Open course → Watch session 1 → Watch session 2 → Assignment unlocks → Answer questions (autosaved) → Review → Submit → View result.

**Administrator:** Create course → Add sessions by Drive file ID or link → Create assignment and questions → Publish → Enrol users → Monitor reports.

**Evaluator:** Open pending queue → Score descriptive answers → Add feedback → Publish result.

## 5. Functional requirements

Priority: **P0** must have, **P1** should have, **P2** could have.

### 5.1 Authentication and users
| ID | Requirement | Priority |
|---|---|---|
| FR-01 | Users sign in with email and password. Google sign-in is optional. | P0 |
| FR-02 | The API enforces role-based authorization on every endpoint. | P0 |
| FR-03 | Users can reset a forgotten password by email. | P1 |
| FR-04 | Administrators can create, deactivate, bulk import (CSV), and enrol users. | P1 |

### 5.2 Courses and sessions
| ID | Requirement | Priority |
|---|---|---|
| FR-05 | Administrators can create, edit, publish, and archive courses. | P0 |
| FR-06 | Administrators can add ordered sessions with title, description, Drive file ID, and duration. | P0 |
| FR-07 | On save, the system checks that the Drive file exists, is a video, and is accessible. | P1 |
| FR-08 | Learners see only published courses in which they are enrolled. | P0 |

### 5.3 Playback and attendance
| ID | Requirement | Priority |
|---|---|---|
| FR-09 | Recordings play inside the app. Learners never receive a raw Drive link. | P0 |
| FR-10 | The system records watched time ranges at least every 15 seconds and on pause or exit. | P0 |
| FR-11 | A session is **Completed** when at least 90% of its unique duration has been watched (configurable). Skipping ahead does not count. | P0 |
| FR-12 | Playback resumes from the last position, on any device. | P1 |
| FR-13 | The dashboard shows each session as Not started, In progress, or Completed. | P0 |

### 5.4 Assignments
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

### 5.5 Evaluation, history, and reports
| ID | Requirement | Priority |
|---|---|---|
| FR-22 | Choice questions are scored automatically. | P1 |
| FR-23 | Evaluators score text answers and add comments. | P1 |
| FR-24 | Learners can view past submissions, scores, and feedback. | P0 |
| FR-25 | Administrators see progress and submission reports filtered by course, user, date, and status. | P1 |
| FR-26 | Reports export to CSV. | P1 |
| FR-27 | Email notifications for enrolment, assignment unlock, and published results. | P2 |

## 6. Screens

| Screen | Roles | Contents |
|---|---|---|
| Login / Reset password | All | Credentials, recovery |
| Dashboard | Learner | Enrolled courses, progress, assignment status |
| Course detail | Learner | Session list, completion state, locked or unlocked assignment |
| Player | Learner | Video, progress, next session |
| Assignment | Learner | Questions, autosave status, review and submit |
| My submissions | Learner | History, scores, feedback |
| Evaluation queue | Evaluator, Admin | Pending submissions, scoring |
| Admin console | Admin | Users, courses, sessions, questions, enrolments, reports |

## 7. Technical architecture

```
React SPA  ──HTTPS/JSON──►  ASP.NET Core Web API  ──►  MS SQL Server
    ▲                              │
    └──────── video stream ────────┴──►  Google Drive API
```

| Layer | Technology |
|---|---|
| Frontend | React 19, Tailwind CSS 4, HTML5, CSS3, Vite, React Router. TypeScript recommended. |
| Backend | ASP.NET Core Web API (.NET 10 LTS), Entity Framework Core |
| Database | MS SQL Server 2019 or later |
| Video | Google Drive API v3 with a service account |
| Auth | ASP.NET Core Identity, short-lived JWT access token, refresh token in an HttpOnly cookie |

The backend is **required**, not optional. A browser cannot safely connect to SQL Server, hold Drive credentials, or enforce the unlock rule.

### 7.1 Google Drive playback decision
The embedded Drive preview player (`/preview` iframe) does not expose playback events to the host page, so it cannot support FR-10 or FR-11.

**Approach:** the API reads the file with a service account and streams it, with HTTP range support, to an HTML5 `<video>` element. The player authenticates with a short-lived, user-bound playback token. Drive files stay private and are shared only with the service account.

**Consequences**
- All video traffic passes through the API server, so bandwidth must be sized for peak concurrent viewers.
- Recordings should be MP4 (H.264/AAC) with fast start.
- Drive API quotas apply. If load tests exceed quota or bandwidth, move recordings to object storage with a CDN.

## 8. Data model

| Table | Key columns |
|---|---|
| Users | UserId PK, FullName, Email (unique), PasswordHash, IsActive, CreatedAt |
| Roles / UserRoles | RoleId, Name / UserId, RoleId |
| Courses | CourseId PK, Title, Description, MinSessionsRequired (default 2, check ≥ 2), Status, CreatedBy, CreatedAt |
| Sessions | SessionId PK, CourseId FK, Title, DriveFileId, DurationSeconds, SortOrder, IsActive |
| Enrollments | EnrollmentId PK, UserId FK, CourseId FK, EnrolledAt; unique (UserId, CourseId) |
| SessionProgress | UserId, SessionId (composite PK), WatchedRanges, WatchedSeconds, LastPositionSeconds, CompletedAt, UpdatedAt |
| Assignments | AssignmentId PK, CourseId FK, Title, Instructions, MaxAttempts, PassMarks, Status |
| Questions | QuestionId PK, AssignmentId FK, QuestionText, QuestionType, Marks, IsRequired, SortOrder, IsActive |
| QuestionOptions | OptionId PK, QuestionId FK, OptionText, IsCorrect, SortOrder |
| Submissions | SubmissionId PK, AssignmentId FK, UserId FK, AttemptNo, Status (Draft, Submitted, Evaluated), SubmittedAt, TotalScore; unique (AssignmentId, UserId, AttemptNo) |
| SubmissionAnswers | AnswerId PK, SubmissionId FK, QuestionId FK, QuestionTextSnapshot, MaxMarksSnapshot, AnswerText, MarksAwarded, EvaluatorComment, EvaluatedBy, EvaluatedAt; unique (SubmissionId, QuestionId) |
| SubmissionAnswerOptions | AnswerId FK, OptionId FK, OptionTextSnapshot |
| AuditLogs | AuditId PK, UserId, Action, EntityName, EntityId, CreatedAt |

Rules: use `NVARCHAR` for user text and UTC `DATETIME2` for timestamps. Records referenced by submissions are deactivated, never hard-deleted.

## 9. API outline

All routes are under `/api/v1` and require authentication except login, refresh, and password reset.

| Method and route | Purpose | Role |
|---|---|---|
| POST `/auth/login`, `/auth/refresh`, `/auth/logout` | Session management | All |
| POST `/auth/forgot-password`, `/auth/reset-password` | Recovery | All |
| GET `/courses`, `/courses/{id}` | Enrolled courses and progress | Learner |
| POST `/sessions/{id}/playback-token` | Authorize playback | Learner |
| GET `/sessions/{id}/stream` | Range-enabled video stream | Learner |
| PUT `/sessions/{id}/progress` | Save watched ranges | Learner |
| GET `/courses/{id}/assignment` | Questions (403 if locked; no answer keys) | Learner |
| PUT `/assignments/{id}/draft` | Autosave | Learner |
| POST `/assignments/{id}/submit` | Final submission, in one transaction | Learner |
| GET `/submissions/mine`, `/submissions/{id}` | History | Owner, Evaluator, Admin |
| PUT `/submissions/{id}/evaluation` | Score answers | Evaluator, Admin |
| CRUD `/admin/users`, `/admin/courses`, `/admin/sessions`, `/admin/questions`, `/admin/enrollments` | Management | Admin |
| GET `/admin/reports/progress`, `/admin/reports/submissions` | Reports and CSV | Admin |

## 10. Non-functional requirements

| Area | Requirement |
|---|---|
| Responsive | Works from 360 px width to desktop; player and forms are touch friendly |
| Browsers | Latest two versions of Chrome, Edge, Firefox, and Safari |
| Performance | API p95 under 500 ms excluding video; first page load under 3 s on 4G |
| Capacity | 500 registered users, 100 concurrent viewers (assumption, to confirm) |
| Security | HTTPS only, hashed passwords, input validation, OWASP Top 10 controls, rate limiting on auth, secrets outside source control |
| Privacy | Learners see only their own records; admin and evaluator changes are audited |
| Accessibility | WCAG 2.2 AA; keyboard operable; captions where available |
| Availability | 99.5% monthly |
| Backup | Daily full and regular log backups; RPO 1 hour, RTO 4 hours |
| Observability | Structured logging, health checks, alerts on stream and submission failures |

## 11. Acceptance criteria

1. With 0 or 1 completed sessions, the assignment shows as locked and the API returns 403.
2. Completing a second distinct session unlocks the assignment without signing in again.
3. Watching the same session twice counts as one session.
4. Seeking to the end of a video does not mark it Completed.
5. Submitting 10 answers creates 1 submission row and 10 answer rows; a failure saves none of them as submitted.
6. Editing a question after submission leaves the historical answer record unchanged.
7. A second submit beyond the attempt limit is rejected.
8. A learner cannot open another learner's submission.
9. All learner flows work on a 360 px mobile screen.

## 12. Release plan

| Phase | Deliverables | Estimate |
|---|---|---|
| 0. Spike | Drive streaming and progress tracking proof of concept, load check | 1 week |
| 1. Foundation | Project setup, database, authentication, roles | 2 weeks |
| 2. Learning | Course and session admin, player, progress | 2 weeks |
| 3. Assignment | Questions, unlock rule, draft, submission, history | 2 weeks |
| 4. Evaluation and reports | Scoring, reports, CSV | 1 week |
| 5. Hardening | Testing, accessibility, security, UAT, deployment | 2 weeks |

Estimates are indicative and assume two to three developers.

## 13. Risks

| Risk | Mitigation |
|---|---|
| Drive quota or server bandwidth limits | Validate in Phase 0; keep video access behind an interface so storage can change |
| Learners play videos unattended or at high speed | Count unique watched ranges, limit playback speed; optional attention prompts |
| Recordings downloaded or captured | Private Drive files and short-lived tokens; capture cannot be fully prevented |
| Drive file moved or deleted | Access check on save and a scheduled validation job |

## 14. Assumptions and open questions

**Assumptions**
- The two-session rule applies per course, with one assignment per course.
- "Attended" means watched to the completion threshold, not merely opened.

**Open questions**
1. Are users internal staff with Google Workspace accounts, or external participants?
2. Is the assignment per course, or one after every pair of sessions?
3. Should answers be scored, or only recorded?
4. Are retakes allowed?
5. How many users and concurrent viewers are expected?
6. Where will it be hosted (IIS on-premises or Azure)?
7. Are certificates needed in a later release?
8. How long must submission records be retained?
