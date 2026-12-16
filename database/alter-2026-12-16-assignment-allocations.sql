/*
  Assignment allocation: only learners an administrator has chosen can see and answer an assignment.
  Run once per existing database (safe to run again). Back up first.
  sqlcmd -S <server> -E -I -b -d MCCTrainingDB -i alter-2026-12-16-assignment-allocations.sql
*/
SET XACT_ABORT ON;
SET NOCOUNT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
BEGIN TRANSACTION;
GO
IF OBJECT_ID(N'dbo.AssignmentAllocations', N'U') IS NULL
BEGIN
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
    CREATE INDEX IX_Allocations_User ON dbo.AssignmentAllocations(UserId);
END
GO
-- Keep learners who already have a draft or a submission. Existing rows, including withdrawn ones, are left alone.
INSERT dbo.AssignmentAllocations (AssignmentId, UserId)
SELECT DISTINCT s.AssignmentId, s.UserId
FROM dbo.Submissions s
WHERE NOT EXISTS (SELECT 1 FROM dbo.AssignmentAllocations a
                  WHERE a.AssignmentId = s.AssignmentId AND a.UserId = s.UserId);
GO
-- Returns the open draft, or creates one if the learner is eligible (FR-14, FR-15, FR-19).
CREATE OR ALTER PROCEDURE dbo.usp_StartAttempt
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
CREATE OR ALTER PROCEDURE dbo.usp_SubmitAssignment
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

COMMIT TRANSACTION;
GO
