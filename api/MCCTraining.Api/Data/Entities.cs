namespace MCCTraining.Api.Data;

public static class RoleNames
{
    public const string Admin = "Administrator";
    public const string Evaluator = "Evaluator";
    public const string Learner = "Learner";
    public const string Staff = Admin + "," + Evaluator;
    public static readonly IReadOnlyDictionary<string, int> Ids =
        new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase) { [Admin] = 1, [Evaluator] = 2, [Learner] = 3 };
}

public static class PublishStatus
{
    public const string Draft = "Draft", Published = "Published", Archived = "Archived";
    public static readonly string[] All = [Draft, Published, Archived];
}

public static class SubmissionStatus
{
    public const string Draft = "Draft", Submitted = "Submitted", Evaluated = "Evaluated";
}

public static class QuestionTypes
{
    public const string Single = "SingleChoice", Multiple = "MultipleChoice", Short = "ShortText", Long = "LongText";
    public static readonly string[] All = [Single, Multiple, Short, Long];
    public static bool IsChoice(string type) => type is Single or Multiple;
}

public class User
{
    public int UserId { get; set; }
    public string FullName { get; set; } = "";
    public string Email { get; set; } = "";
    public string? PasswordHash { get; set; }
    public bool IsActive { get; set; } = true;
    public int AccessFailedCount { get; set; }
    public DateTime? LockoutEndAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class Role { public int RoleId { get; set; } public string Name { get; set; } = ""; }
public class UserRole { public int UserId { get; set; } public int RoleId { get; set; } }

public class UserToken
{
    public const string Refresh = "Refresh", PasswordReset = "PasswordReset";
    public long TokenId { get; set; }
    public int UserId { get; set; }
    public string TokenType { get; set; } = "";
    public byte[] TokenHash { get; set; } = [];
    public DateTime ExpiresAt { get; set; }
    public DateTime? UsedAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class Course
{
    public int CourseId { get; set; }
    public string Title { get; set; } = "";
    public string? Description { get; set; }
    public int MinSessionsRequired { get; set; } = 2;
    public byte CompletionThresholdPercent { get; set; } = 90;
    public string Status { get; set; } = PublishStatus.Draft;
    public int CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class Session
{
    public int SessionId { get; set; }
    public int CourseId { get; set; }
    public string Title { get; set; } = "";
    public string? Description { get; set; }
    public string DriveFileId { get; set; } = "";
    public int DurationSeconds { get; set; }
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
}

public class Enrollment
{
    public int EnrollmentId { get; set; }
    public int UserId { get; set; }
    public int CourseId { get; set; }
    public int ExtraAttempts { get; set; }
    public DateTime EnrolledAt { get; set; } = DateTime.UtcNow;
}

public class SessionProgress
{
    public int UserId { get; set; }
    public int SessionId { get; set; }
    public string WatchedRanges { get; set; } = "[]";
    public int WatchedSeconds { get; set; }
    public int LastPositionSeconds { get; set; }
    public DateTime? CompletedAt { get; set; }
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class Assignment
{
    public int AssignmentId { get; set; }
    public int CourseId { get; set; }
    public string Title { get; set; } = "";
    public string? Instructions { get; set; }
    public int MaxAttempts { get; set; } = 1;
    public decimal? PassMarks { get; set; }
    public string Status { get; set; } = PublishStatus.Draft;
}

public class AssignmentAllocation
{
    public int AllocationId { get; set; }
    public int AssignmentId { get; set; }
    public int UserId { get; set; }
    public bool IsActive { get; set; } = true;
    public int? AllocatedBy { get; set; }
    public DateTime AllocatedAt { get; set; } = DateTime.UtcNow;
}

public class Question
{
    public int QuestionId { get; set; }
    public int AssignmentId { get; set; }
    public string QuestionText { get; set; } = "";
    public string QuestionType { get; set; } = "";
    public decimal Marks { get; set; }
    public bool IsRequired { get; set; } = true;
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
}

public class QuestionOption
{
    public int OptionId { get; set; }
    public int QuestionId { get; set; }
    public string OptionText { get; set; } = "";
    public bool IsCorrect { get; set; }
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
}

public class Submission
{
    public int SubmissionId { get; set; }
    public int AssignmentId { get; set; }
    public int UserId { get; set; }
    public int AttemptNo { get; set; }
    public string Status { get; set; } = SubmissionStatus.Draft;
    public DateTime CreatedAt { get; set; }
    public DateTime? SubmittedAt { get; set; }
    public decimal? TotalScore { get; set; }
}

public class SubmissionAnswer
{
    public long AnswerId { get; set; }
    public int SubmissionId { get; set; }
    public int AssignmentId { get; set; }
    public int QuestionId { get; set; }
    public string QuestionTextSnapshot { get; set; } = "";
    public decimal MaxMarksSnapshot { get; set; }
    public string? AnswerText { get; set; }
    public decimal? MarksAwarded { get; set; }
    public string? EvaluatorComment { get; set; }
    public int? EvaluatedBy { get; set; }
    public DateTime? EvaluatedAt { get; set; }
}

public class SubmissionAnswerOption
{
    public long AnswerId { get; set; }
    public int OptionId { get; set; }
    public int QuestionId { get; set; }
    public string OptionTextSnapshot { get; set; } = "";
}

public class ContactMessage
{
    public int MessageId { get; set; }
    public string FullName { get; set; } = "";
    public string Email { get; set; } = "";
    public string Subject { get; set; } = "";
    public string Message { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class Notice
{
    public int NoticeId { get; set; }
    public string Title { get; set; } = "";
    public string Message { get; set; } = "";
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class TrainingEvent
{
    public int EventId { get; set; }
    public string Title { get; set; } = "";
    public DateOnly EventDate { get; set; }
    public TimeOnly? StartTime { get; set; }
    public string? Details { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class AuditLog
{
    public long AuditId { get; set; }
    public int? UserId { get; set; }
    public string Action { get; set; } = "";
    public string EntityName { get; set; } = "";
    public string? EntityId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
