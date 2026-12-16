/*
  MCC Training Application - database script (PRD v1.0)
  Target : Microsoft SQL Server 2019 or later
  Run    : SSMS, or  sqlcmd -S <server> -E -I -b -i MCCTrainingDB.sql
  Note   : For a new installation only. It stops if the tables already exist.
           All timestamps are UTC.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF DB_ID(N'MCCTrainingDB') IS NULL
    CREATE DATABASE MCCTrainingDB;
GO
USE MCCTrainingDB;
GO

IF OBJECT_ID(N'dbo.Users', N'U') IS NOT NULL
BEGIN
    RAISERROR(N'MCCTrainingDB already contains tables. Nothing was changed.', 16, 1);
    SET NOEXEC ON;
END
GO

/* ---------- Users and security ---------- */
CREATE TABLE dbo.Users
(
    UserId            INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Users PRIMARY KEY,
    FullName          NVARCHAR(150)  NOT NULL,
    Email             NVARCHAR(256)  NOT NULL CONSTRAINT UQ_Users_Email UNIQUE,
    PasswordHash      NVARCHAR(500)  NULL,          -- NULL for Google-only accounts
    IsActive          BIT            NOT NULL CONSTRAINT DF_Users_IsActive DEFAULT 1,
    AccessFailedCount INT            NOT NULL CONSTRAINT DF_Users_Failed DEFAULT 0,
    LockoutEndAt      DATETIME2(3)   NULL,
    CreatedAt         DATETIME2(3)   NOT NULL CONSTRAINT DF_Users_CreatedAt DEFAULT SYSUTCDATETIME()
);

CREATE TABLE dbo.Roles
(
    RoleId INT          NOT NULL CONSTRAINT PK_Roles PRIMARY KEY,
    Name   NVARCHAR(50) NOT NULL CONSTRAINT UQ_Roles_Name UNIQUE
);

CREATE TABLE dbo.UserRoles
(
    UserId INT NOT NULL CONSTRAINT FK_UserRoles_Users REFERENCES dbo.Users(UserId),
    RoleId INT NOT NULL CONSTRAINT FK_UserRoles_Roles REFERENCES dbo.Roles(RoleId),
    CONSTRAINT PK_UserRoles PRIMARY KEY (UserId, RoleId)
);

-- Refresh and password-reset tokens. Store only the SHA-256 hash.
CREATE TABLE dbo.UserTokens
(
    TokenId   BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_UserTokens PRIMARY KEY,
    UserId    INT           NOT NULL CONSTRAINT FK_UserTokens_Users REFERENCES dbo.Users(UserId),
    TokenType VARCHAR(20)   NOT NULL CONSTRAINT CK_UserTokens_Type CHECK (TokenType IN ('Refresh','PasswordReset')),
    TokenHash VARBINARY(32) NOT NULL CONSTRAINT UQ_UserTokens_Hash UNIQUE,
    ExpiresAt DATETIME2(3)  NOT NULL,
    UsedAt    DATETIME2(3)  NULL,                   -- used or revoked
    CreatedAt DATETIME2(3)  NOT NULL CONSTRAINT DF_UserTokens_CreatedAt DEFAULT SYSUTCDATETIME()
);

/* ---------- Courses and sessions ---------- */
CREATE TABLE dbo.Courses
(
    CourseId                   INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Courses PRIMARY KEY,
    Title                      NVARCHAR(200)  NOT NULL,
    Description                NVARCHAR(2000) NULL,
    MinSessionsRequired        INT            NOT NULL CONSTRAINT DF_Courses_Min DEFAULT 2
                               CONSTRAINT CK_Courses_Min CHECK (MinSessionsRequired >= 2),
    CompletionThresholdPercent TINYINT        NOT NULL CONSTRAINT DF_Courses_Threshold DEFAULT 90
                               CONSTRAINT CK_Courses_Threshold CHECK (CompletionThresholdPercent BETWEEN 1 AND 100),
    Status                     VARCHAR(20)    NOT NULL CONSTRAINT DF_Courses_Status DEFAULT 'Draft'
                               CONSTRAINT CK_Courses_Status CHECK (Status IN ('Draft','Published','Archived')),
    CreatedBy                  INT            NOT NULL CONSTRAINT FK_Courses_Users REFERENCES dbo.Users(UserId),
    CreatedAt                  DATETIME2(3)   NOT NULL CONSTRAINT DF_Courses_CreatedAt DEFAULT SYSUTCDATETIME()
);

CREATE TABLE dbo.Sessions
(
    SessionId       INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Sessions PRIMARY KEY,
    CourseId        INT            NOT NULL CONSTRAINT FK_Sessions_Courses REFERENCES dbo.Courses(CourseId),
    Title           NVARCHAR(200)  NOT NULL,
    Description     NVARCHAR(2000) NULL,
    DriveFileId     NVARCHAR(128)  NOT NULL,
    DurationSeconds INT            NOT NULL CONSTRAINT CK_Sessions_Duration CHECK (DurationSeconds > 0),
    SortOrder       INT            NOT NULL CONSTRAINT DF_Sessions_Sort DEFAULT 0,
    IsActive        BIT            NOT NULL CONSTRAINT DF_Sessions_IsActive DEFAULT 1
);

CREATE TABLE dbo.Enrollments
(
    EnrollmentId  INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Enrollments PRIMARY KEY,
    UserId        INT          NOT NULL CONSTRAINT FK_Enrollments_Users REFERENCES dbo.Users(UserId),
    CourseId      INT          NOT NULL CONSTRAINT FK_Enrollments_Courses REFERENCES dbo.Courses(CourseId),
    ExtraAttempts INT          NOT NULL CONSTRAINT DF_Enrollments_Extra DEFAULT 0
                  CONSTRAINT CK_Enrollments_Extra CHECK (ExtraAttempts >= 0),
    EnrolledAt    DATETIME2(3) NOT NULL CONSTRAINT DF_Enrollments_At DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_Enrollments UNIQUE (UserId, CourseId)
);

CREATE TABLE dbo.SessionProgress
(
    UserId              INT           NOT NULL CONSTRAINT FK_SessionProgress_Users REFERENCES dbo.Users(UserId),
    SessionId           INT           NOT NULL CONSTRAINT FK_SessionProgress_Sessions REFERENCES dbo.Sessions(SessionId),
    WatchedRanges       NVARCHAR(MAX) NOT NULL CONSTRAINT DF_SessionProgress_Ranges DEFAULT N'[]'
                        CONSTRAINT CK_SessionProgress_Json CHECK (ISJSON(WatchedRanges) = 1),  -- e.g. [[0,120],[300,450]]
    WatchedSeconds      INT           NOT NULL CONSTRAINT DF_SessionProgress_Secs DEFAULT 0 CHECK (WatchedSeconds >= 0),
    LastPositionSeconds INT           NOT NULL CONSTRAINT DF_SessionProgress_Pos DEFAULT 0 CHECK (LastPositionSeconds >= 0),
    CompletedAt         DATETIME2(3)  NULL,         -- set by the API when the threshold is reached
    UpdatedAt           DATETIME2(3)  NOT NULL CONSTRAINT DF_SessionProgress_At DEFAULT SYSUTCDATETIME(),
    CONSTRAINT PK_SessionProgress PRIMARY KEY (UserId, SessionId)
);

/* ---------- Assignments and questions ---------- */
CREATE TABLE dbo.Assignments
(
    AssignmentId INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Assignments PRIMARY KEY,
    CourseId     INT            NOT NULL CONSTRAINT FK_Assignments_Courses REFERENCES dbo.Courses(CourseId)
                 CONSTRAINT UQ_Assignments_Course UNIQUE,   -- one assignment per course
    Title        NVARCHAR(200)  NOT NULL,
    Instructions NVARCHAR(MAX)  NULL,
    MaxAttempts  INT            NOT NULL CONSTRAINT DF_Assignments_Max DEFAULT 1 CHECK (MaxAttempts >= 1),
    PassMarks    DECIMAL(7,2)   NULL CHECK (PassMarks >= 0),
    Status       VARCHAR(20)    NOT NULL CONSTRAINT DF_Assignments_Status DEFAULT 'Draft'
                 CONSTRAINT CK_Assignments_Status CHECK (Status IN ('Draft','Published','Archived'))
);

CREATE TABLE dbo.Questions
(
    QuestionId   INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Questions PRIMARY KEY,
    AssignmentId INT            NOT NULL CONSTRAINT FK_Questions_Assignments REFERENCES dbo.Assignments(AssignmentId),
    QuestionText NVARCHAR(2000) NOT NULL,
    QuestionType VARCHAR(20)    NOT NULL
                 CONSTRAINT CK_Questions_Type CHECK (QuestionType IN ('SingleChoice','MultipleChoice','ShortText','LongText')),
    Marks        DECIMAL(5,2)   NOT NULL CHECK (Marks >= 0),
    IsRequired   BIT            NOT NULL CONSTRAINT DF_Questions_Required DEFAULT 1,
    SortOrder    INT            NOT NULL CONSTRAINT DF_Questions_Sort DEFAULT 0,
    IsActive     BIT            NOT NULL CONSTRAINT DF_Questions_IsActive DEFAULT 1,
    CONSTRAINT UQ_Questions_Assignment UNIQUE (QuestionId, AssignmentId)
);

CREATE TABLE dbo.QuestionOptions
(
    OptionId   INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_QuestionOptions PRIMARY KEY,
    QuestionId INT            NOT NULL CONSTRAINT FK_QuestionOptions_Questions REFERENCES dbo.Questions(QuestionId),
    OptionText NVARCHAR(1000) NOT NULL,
    IsCorrect  BIT            NOT NULL CONSTRAINT DF_QuestionOptions_Correct DEFAULT 0,
    SortOrder  INT            NOT NULL CONSTRAINT DF_QuestionOptions_Sort DEFAULT 0,
    IsActive   BIT            NOT NULL CONSTRAINT DF_QuestionOptions_IsActive DEFAULT 1,
    CONSTRAINT UQ_QuestionOptions_Question UNIQUE (OptionId, QuestionId)
);

/* ---------- Submissions ---------- */
CREATE TABLE dbo.Submissions
(
    SubmissionId INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Submissions PRIMARY KEY,
    AssignmentId INT          NOT NULL CONSTRAINT FK_Submissions_Assignments REFERENCES dbo.Assignments(AssignmentId),
    UserId       INT          NOT NULL CONSTRAINT FK_Submissions_Users REFERENCES dbo.Users(UserId),
    AttemptNo    INT          NOT NULL CHECK (AttemptNo >= 1),
    Status       VARCHAR(20)  NOT NULL CONSTRAINT DF_Submissions_Status DEFAULT 'Draft'
                 CONSTRAINT CK_Submissions_Status CHECK (Status IN ('Draft','Submitted','Evaluated')),
    CreatedAt    DATETIME2(3) NOT NULL CONSTRAINT DF_Submissions_CreatedAt DEFAULT SYSUTCDATETIME(),
    SubmittedAt  DATETIME2(3) NULL,
    TotalScore   DECIMAL(7,2) NULL,
    CONSTRAINT UQ_Submissions_Attempt UNIQUE (AssignmentId, UserId, AttemptNo),
    CONSTRAINT UQ_Submissions_Assignment UNIQUE (SubmissionId, AssignmentId),
    CONSTRAINT CK_Submissions_SubmittedAt CHECK (Status = 'Draft' OR SubmittedAt IS NOT NULL)
);

-- One row per question per attempt. AssignmentId guarantees the question belongs to the assignment.
CREATE TABLE dbo.SubmissionAnswers
(
    AnswerId             BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_SubmissionAnswers PRIMARY KEY,
    SubmissionId         INT            NOT NULL,
    AssignmentId         INT            NOT NULL,
    QuestionId           INT            NOT NULL,
    QuestionTextSnapshot NVARCHAR(2000) NOT NULL,
    MaxMarksSnapshot     DECIMAL(5,2)   NOT NULL,
    AnswerText           NVARCHAR(MAX)  NULL,       -- text questions only
    MarksAwarded         DECIMAL(5,2)   NULL,
    EvaluatorComment     NVARCHAR(2000) NULL,
    EvaluatedBy          INT            NULL CONSTRAINT FK_SubmissionAnswers_Evaluator REFERENCES dbo.Users(UserId),
    EvaluatedAt          DATETIME2(3)   NULL,
    CONSTRAINT FK_SubmissionAnswers_Submissions FOREIGN KEY (SubmissionId, AssignmentId)
        REFERENCES dbo.Submissions(SubmissionId, AssignmentId),
    CONSTRAINT FK_SubmissionAnswers_Questions FOREIGN KEY (QuestionId, AssignmentId)
        REFERENCES dbo.Questions(QuestionId, AssignmentId),
    CONSTRAINT UQ_SubmissionAnswers UNIQUE (SubmissionId, QuestionId),
    CONSTRAINT UQ_SubmissionAnswers_Question UNIQUE (AnswerId, QuestionId),
    CONSTRAINT CK_SubmissionAnswers_Marks CHECK (MarksAwarded BETWEEN 0 AND MaxMarksSnapshot)
);

-- Selected options. QuestionId guarantees the option belongs to the answered question.
CREATE TABLE dbo.SubmissionAnswerOptions
(
    AnswerId           BIGINT         NOT NULL,
    OptionId           INT            NOT NULL,
    QuestionId         INT            NOT NULL,
    OptionTextSnapshot NVARCHAR(1000) NOT NULL,
    CONSTRAINT PK_SubmissionAnswerOptions PRIMARY KEY (AnswerId, OptionId),
    CONSTRAINT FK_SubmissionAnswerOptions_Answers FOREIGN KEY (AnswerId, QuestionId)
        REFERENCES dbo.SubmissionAnswers(AnswerId, QuestionId),
    CONSTRAINT FK_SubmissionAnswerOptions_Options FOREIGN KEY (OptionId, QuestionId)
        REFERENCES dbo.QuestionOptions(OptionId, QuestionId)
);

-- Who an administrator has given each assignment to. Withdrawn (IsActive = 0), never deleted.
CREATE TABLE dbo.AssignmentAllocations
(
    AllocationId INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_AssignmentAllocations PRIMARY KEY,
    AssignmentId INT          NOT NULL CONSTRAINT FK_Allocations_Assignments REFERENCES dbo.Assignments(AssignmentId),
    UserId       INT          NOT NULL CONSTRAINT FK_Allocations_Users REFERENCES dbo.Users(UserId),
    IsActive     BIT          NOT NULL CONSTRAINT DF_Allocations_IsActive DEFAULT 1,
    AllocatedBy  INT          NULL CONSTRAINT FK_Allocations_By REFERENCES dbo.Users(UserId),  -- NULL: added by a database update
    AllocatedAt  DATETIME2(3) NOT NULL CONSTRAINT DF_Allocations_At DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_Allocations UNIQUE (AssignmentId, UserId)
);

CREATE TABLE dbo.AuditLogs
(
    AuditId    BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_AuditLogs PRIMARY KEY,
    UserId     INT           NULL CONSTRAINT FK_AuditLogs_Users REFERENCES dbo.Users(UserId),
    Action     NVARCHAR(50)  NOT NULL,
    EntityName NVARCHAR(100) NOT NULL,
    EntityId   NVARCHAR(50)  NULL,
    CreatedAt  DATETIME2(3)  NOT NULL CONSTRAINT DF_AuditLogs_At DEFAULT SYSUTCDATETIME()
);

-- Messages sent from the public Contact Us page.
CREATE TABLE dbo.ContactMessages
(
    MessageId INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_ContactMessages PRIMARY KEY,
    FullName  NVARCHAR(150)  NOT NULL,
    Email     NVARCHAR(256)  NOT NULL,
    Subject   NVARCHAR(200)  NOT NULL,
    Message   NVARCHAR(4000) NOT NULL,
    CreatedAt DATETIME2(3)   NOT NULL CONSTRAINT DF_ContactMessages_At DEFAULT SYSUTCDATETIME()
);

-- Noticeboard on the home page. Notices are hidden (IsActive = 0), not deleted.
CREATE TABLE dbo.Notices
(
    NoticeId  INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Notices PRIMARY KEY,
    Title     NVARCHAR(200)  NOT NULL,
    Message   NVARCHAR(2000) NOT NULL,
    IsActive  BIT            NOT NULL CONSTRAINT DF_Notices_IsActive DEFAULT 1,
    CreatedAt DATETIME2(3)   NOT NULL CONSTRAINT DF_Notices_At DEFAULT SYSUTCDATETIME()
);

-- Training events marked on the home page calendar. Events are hidden (IsActive = 0), not deleted.
CREATE TABLE dbo.TrainingEvents
(
    EventId   INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_TrainingEvents PRIMARY KEY,
    Title     NVARCHAR(200)  NOT NULL,
    EventDate DATE           NOT NULL,
    StartTime TIME(0)        NULL,
    Details   NVARCHAR(1000) NULL,
    IsActive  BIT            NOT NULL CONSTRAINT DF_TrainingEvents_IsActive DEFAULT 1,
    CreatedAt DATETIME2(3)   NOT NULL CONSTRAINT DF_TrainingEvents_At DEFAULT SYSUTCDATETIME()
);

/* ---------- Indexes ---------- */
CREATE INDEX IX_UserTokens_User        ON dbo.UserTokens(UserId, TokenType);
CREATE INDEX IX_Sessions_Course        ON dbo.Sessions(CourseId, SortOrder);
CREATE INDEX IX_Enrollments_Course     ON dbo.Enrollments(CourseId);
CREATE INDEX IX_SessionProgress_Session ON dbo.SessionProgress(SessionId);
CREATE INDEX IX_Questions_Assignment   ON dbo.Questions(AssignmentId, SortOrder);
CREATE INDEX IX_QuestionOptions_Question ON dbo.QuestionOptions(QuestionId, SortOrder);
CREATE INDEX IX_Submissions_User       ON dbo.Submissions(UserId);
CREATE INDEX IX_Submissions_Status     ON dbo.Submissions(Status, SubmittedAt);
CREATE UNIQUE INDEX UX_Submissions_OneDraft ON dbo.Submissions(AssignmentId, UserId) WHERE Status = 'Draft';
CREATE INDEX IX_Allocations_User       ON dbo.AssignmentAllocations(UserId);
CREATE INDEX IX_TrainingEvents_Date    ON dbo.TrainingEvents(EventDate);
CREATE INDEX IX_AuditLogs_Entity       ON dbo.AuditLogs(EntityName, EntityId, CreatedAt);

INSERT dbo.Roles (RoleId, Name) VALUES (1, N'Administrator'), (2, N'Evaluator'), (3, N'Learner');
GO

/* ---------- Views ---------- */
-- Progress per enrolment, including whether the assignment is unlocked (FR-14).
CREATE VIEW dbo.vCourseProgress
AS
SELECT e.UserId,
       e.CourseId,
       COUNT(s.SessionId)    AS TotalSessions,
       COUNT(p.CompletedAt)  AS CompletedSessions,
       c.MinSessionsRequired,
       CAST(CASE WHEN COUNT(p.CompletedAt) >= c.MinSessionsRequired THEN 1 ELSE 0 END AS BIT) AS IsAssignmentUnlocked
FROM dbo.Enrollments e
JOIN dbo.Courses c ON c.CourseId = e.CourseId
LEFT JOIN dbo.Sessions s ON s.CourseId = e.CourseId AND s.IsActive = 1
LEFT JOIN dbo.SessionProgress p ON p.SessionId = s.SessionId AND p.UserId = e.UserId
GROUP BY e.UserId, e.CourseId, c.MinSessionsRequired;
GO

CREATE VIEW dbo.vSubmissionReport
AS
SELECT sb.SubmissionId, u.UserId, u.FullName, u.Email, c.CourseId, c.Title AS CourseTitle,
       a.AssignmentId, a.Title AS AssignmentTitle, sb.AttemptNo, sb.Status, sb.SubmittedAt,
       sb.TotalScore, a.PassMarks
FROM dbo.Submissions sb
JOIN dbo.Users u       ON u.UserId = sb.UserId
JOIN dbo.Assignments a ON a.AssignmentId = sb.AssignmentId
JOIN dbo.Courses c     ON c.CourseId = a.CourseId;
GO

/* ---------- Triggers: submitted records are read-only (FR-19, FR-21) ---------- */
CREATE TRIGGER dbo.trg_Submissions_Protect ON dbo.Submissions
AFTER UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM deleted d LEFT JOIN inserted i ON i.SubmissionId = d.SubmissionId
               WHERE d.Status <> 'Draft'
                 AND (i.SubmissionId IS NULL OR i.Status = 'Draft'
                      OR i.UserId <> d.UserId OR i.AssignmentId <> d.AssignmentId
                      OR i.AttemptNo <> d.AttemptNo OR i.SubmittedAt <> d.SubmittedAt))
        THROW 51001, 'A submitted attempt cannot be changed or deleted.', 1;
END
GO

CREATE TRIGGER dbo.trg_SubmissionAnswers_Protect ON dbo.SubmissionAnswers
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    -- Evaluation columns may change after submission; the learner's record may not.
    IF EXISTS
    (
        SELECT 1
        FROM (
            (SELECT AnswerId, SubmissionId, QuestionId, QuestionTextSnapshot, MaxMarksSnapshot, AnswerText FROM inserted
             EXCEPT
             SELECT AnswerId, SubmissionId, QuestionId, QuestionTextSnapshot, MaxMarksSnapshot, AnswerText FROM deleted)
            UNION ALL
            (SELECT AnswerId, SubmissionId, QuestionId, QuestionTextSnapshot, MaxMarksSnapshot, AnswerText FROM deleted
             EXCEPT
             SELECT AnswerId, SubmissionId, QuestionId, QuestionTextSnapshot, MaxMarksSnapshot, AnswerText FROM inserted)
        ) x
        JOIN dbo.Submissions s ON s.SubmissionId = x.SubmissionId
        WHERE s.Status <> 'Draft'
    )
        THROW 51002, 'Answers of a submitted attempt cannot be changed.', 1;
END
GO

CREATE TRIGGER dbo.trg_SubmissionAnswerOptions_Protect ON dbo.SubmissionAnswerOptions
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1
               FROM (SELECT AnswerId FROM inserted UNION SELECT AnswerId FROM deleted) x
               JOIN dbo.SubmissionAnswers a ON a.AnswerId = x.AnswerId
               JOIN dbo.Submissions s ON s.SubmissionId = a.SubmissionId
               WHERE s.Status <> 'Draft')
        THROW 51003, 'Selected options of a submitted attempt cannot be changed.', 1;
END
GO

/* ---------- Stored procedures ---------- */
-- Returns the open draft, or creates one if the learner is eligible (FR-14, FR-15, FR-19).
CREATE PROCEDURE dbo.usp_StartAttempt
    @UserId       INT,
    @AssignmentId INT,
    @SubmissionId INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @CourseId INT, @Allowed INT, @Used INT;

    SELECT @CourseId = a.CourseId, @Allowed = a.MaxAttempts + e.ExtraAttempts
    FROM dbo.Assignments a
    JOIN dbo.Courses c     ON c.CourseId = a.CourseId AND c.Status = 'Published'
    JOIN dbo.Enrollments e ON e.CourseId = a.CourseId AND e.UserId = @UserId
    JOIN dbo.Users u       ON u.UserId = e.UserId AND u.IsActive = 1
    WHERE a.AssignmentId = @AssignmentId AND a.Status = 'Published';

    IF @CourseId IS NULL
        THROW 51010, 'Assignment is not available to this user.', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.AssignmentAllocations
                   WHERE AssignmentId = @AssignmentId AND UserId = @UserId AND IsActive = 1)
        THROW 51024, 'This assignment has not been allocated to you. Please contact your administrator.', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.vCourseProgress
                   WHERE UserId = @UserId AND CourseId = @CourseId AND IsAssignmentUnlocked = 1)
        THROW 51011, 'Assignment is locked. Complete the required sessions first.', 1;

    BEGIN TRY
    BEGIN TRANSACTION;

    SET @SubmissionId = NULL;
    SELECT @SubmissionId = SubmissionId
    FROM dbo.Submissions WITH (UPDLOCK, HOLDLOCK)
    WHERE AssignmentId = @AssignmentId AND UserId = @UserId AND Status = 'Draft';

    IF @SubmissionId IS NULL
    BEGIN
        SELECT @Used = COUNT(*)
        FROM dbo.Submissions WITH (UPDLOCK, HOLDLOCK)
        WHERE AssignmentId = @AssignmentId AND UserId = @UserId;

        IF @Used >= @Allowed
            THROW 51012, 'No attempts remaining.', 1;

        INSERT dbo.Submissions (AssignmentId, UserId, AttemptNo)
        VALUES (@AssignmentId, @UserId, @Used + 1);

        SET @SubmissionId = SCOPE_IDENTITY();
    END

    COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

-- Validates, snapshots, auto-scores and submits a draft in one transaction (FR-18, FR-20, FR-22).
CREATE PROCEDURE dbo.usp_SubmitAssignment
    @UserId       INT,
    @SubmissionId INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @AssignmentId INT;

    BEGIN TRY
    BEGIN TRANSACTION;

    SELECT @AssignmentId = AssignmentId
    FROM dbo.Submissions WITH (UPDLOCK, HOLDLOCK)
    WHERE SubmissionId = @SubmissionId AND UserId = @UserId AND Status = 'Draft';

    IF @AssignmentId IS NULL
        THROW 51020, 'No draft found for this user.', 1;

    -- Held until commit, so an allocation cannot be withdrawn while the attempt is being submitted.
    IF NOT EXISTS (SELECT 1 FROM dbo.AssignmentAllocations WITH (HOLDLOCK)
                   WHERE AssignmentId = @AssignmentId AND UserId = @UserId AND IsActive = 1)
        THROW 51024, 'This assignment has not been allocated to you. Please contact your administrator.', 1;

    IF NOT EXISTS (SELECT 1
                   FROM dbo.Assignments a
                   JOIN dbo.vCourseProgress p ON p.CourseId = a.CourseId AND p.UserId = @UserId
                   WHERE a.AssignmentId = @AssignmentId AND a.Status = 'Published' AND p.IsAssignmentUnlocked = 1)
        THROW 51021, 'Assignment is locked or no longer available.', 1;

    IF EXISTS
    (
        SELECT 1
        FROM dbo.Questions q
        LEFT JOIN dbo.SubmissionAnswers a ON a.QuestionId = q.QuestionId AND a.SubmissionId = @SubmissionId
        WHERE q.AssignmentId = @AssignmentId AND q.IsActive = 1 AND q.IsRequired = 1
          AND CASE
                WHEN q.QuestionType IN ('ShortText','LongText')
                     AND LEN(TRIM(NCHAR(9) + NCHAR(10) + NCHAR(13) + N' ' FROM a.AnswerText)) > 0 THEN 1
                WHEN q.QuestionType IN ('SingleChoice','MultipleChoice')
                     AND EXISTS (SELECT 1 FROM dbo.SubmissionAnswerOptions o WHERE o.AnswerId = a.AnswerId) THEN 1
                ELSE 0
              END = 0
    )
        THROW 51022, 'All required questions must be answered.', 1;

    IF EXISTS (SELECT 1
               FROM dbo.SubmissionAnswers a
               JOIN dbo.Questions q ON q.QuestionId = a.QuestionId AND q.QuestionType = 'SingleChoice'
               JOIN dbo.SubmissionAnswerOptions o ON o.AnswerId = a.AnswerId
               WHERE a.SubmissionId = @SubmissionId
               GROUP BY a.AnswerId
               HAVING COUNT(*) > 1)
        THROW 51023, 'A single-choice question has more than one selection.', 1;

    -- Every active question gets a row, including skipped optional ones.
    INSERT dbo.SubmissionAnswers (SubmissionId, AssignmentId, QuestionId, QuestionTextSnapshot, MaxMarksSnapshot)
    SELECT @SubmissionId, q.AssignmentId, q.QuestionId, q.QuestionText, q.Marks
    FROM dbo.Questions q
    WHERE q.AssignmentId = @AssignmentId AND q.IsActive = 1
      AND NOT EXISTS (SELECT 1 FROM dbo.SubmissionAnswers a
                      WHERE a.SubmissionId = @SubmissionId AND a.QuestionId = q.QuestionId);

    -- Refresh snapshots to the wording in force at submission.
    UPDATE a
    SET QuestionTextSnapshot = q.QuestionText, MaxMarksSnapshot = q.Marks
    FROM dbo.SubmissionAnswers a
    JOIN dbo.Questions q ON q.QuestionId = a.QuestionId
    WHERE a.SubmissionId = @SubmissionId;

    UPDATE so
    SET OptionTextSnapshot = o.OptionText
    FROM dbo.SubmissionAnswerOptions so
    JOIN dbo.SubmissionAnswers a ON a.AnswerId = so.AnswerId
    JOIN dbo.QuestionOptions o   ON o.OptionId = so.OptionId
    WHERE a.SubmissionId = @SubmissionId;

    -- Choice questions: full marks only when the selection exactly matches the correct options.
    UPDATE a
    SET MarksAwarded = CASE
            WHEN EXISTS (SELECT o.OptionId FROM dbo.QuestionOptions o
                         WHERE o.QuestionId = a.QuestionId AND o.IsActive = 1 AND o.IsCorrect = 1
                         EXCEPT
                         SELECT s.OptionId FROM dbo.SubmissionAnswerOptions s WHERE s.AnswerId = a.AnswerId)
              OR EXISTS (SELECT s.OptionId FROM dbo.SubmissionAnswerOptions s WHERE s.AnswerId = a.AnswerId
                         EXCEPT
                         SELECT o.OptionId FROM dbo.QuestionOptions o
                         WHERE o.QuestionId = a.QuestionId AND o.IsActive = 1 AND o.IsCorrect = 1)
            THEN 0 ELSE a.MaxMarksSnapshot END,
        EvaluatedAt = SYSUTCDATETIME()
    FROM dbo.SubmissionAnswers a
    JOIN dbo.Questions q ON q.QuestionId = a.QuestionId
    WHERE a.SubmissionId = @SubmissionId AND q.QuestionType IN ('SingleChoice','MultipleChoice');

    -- Evaluated immediately when nothing needs manual scoring.
    UPDATE s
    SET Status      = CASE WHEN t.Pending = 0 THEN 'Evaluated' ELSE 'Submitted' END,
        SubmittedAt = SYSUTCDATETIME(),
        TotalScore  = CASE WHEN t.Pending = 0 THEN t.Score END
    FROM dbo.Submissions s
    CROSS APPLY (SELECT COUNT(*) - COUNT(MarksAwarded) AS Pending, ISNULL(SUM(MarksAwarded), 0) AS Score
                 FROM dbo.SubmissionAnswers WHERE SubmissionId = s.SubmissionId) t
    WHERE s.SubmissionId = @SubmissionId;

    COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

SET NOEXEC OFF;
GO
