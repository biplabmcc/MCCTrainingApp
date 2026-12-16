using System.ComponentModel.DataAnnotations;

namespace MCCTraining.Api;

// Auth
public record LoginRequest([Required, EmailAddress] string Email, [Required] string Password);
public record ForgotPasswordRequest([Required, EmailAddress] string Email);
public record ResetPasswordRequest([Required] string Token, [Required, StringLength(128, MinimumLength = 10)] string NewPassword);
public record UserInfo(int UserId, string FullName, string Email, IReadOnlyList<string> Roles);
public record AuthResponse(string AccessToken, DateTime ExpiresAt, UserInfo User);

public record RegisterRequest([Required, StringLength(150)] string FullName, [Required, EmailAddress, StringLength(256)] string Email,
    [Required, StringLength(128, MinimumLength = 10)] string Password);
public record ContactRequest([Required, StringLength(150)] string FullName, [Required, EmailAddress, StringLength(256)] string Email,
    [Required, StringLength(200)] string Subject, [Required, StringLength(4000)] string Message);

// Noticeboard
public record NoticeInput([Required, StringLength(200)] string Title, [Required, StringLength(2000)] string Message, bool IsActive);
public record NoticeItem(int NoticeId, string Title, string Message, DateTime CreatedAt);

// Calendar
public record EventInput([Required, StringLength(200)] string Title, [Required] DateOnly? EventDate, TimeOnly? StartTime,
    [StringLength(1000)] string? Details, bool IsActive);
public record EventItem(int EventId, string Title, DateOnly EventDate, TimeOnly? StartTime, string? Details);

// Learner
public record CourseSummary(int CourseId, string Title, string? Description, int TotalSessions, int CompletedSessions,
    int MinSessionsRequired, bool IsAssignmentUnlocked, string AssignmentStatus, bool Started);
public record SessionItem(int SessionId, string Title, string? Description, int DurationSeconds, int SortOrder,
    string State, int WatchedSeconds, int LastPositionSeconds);
public record CourseDetail(CourseSummary Course, IReadOnlyList<SessionItem> Sessions, int? AssignmentId);
public record LatestSession(int SessionId, int CourseId, string Title, string CourseTitle, int DurationSeconds);

// Reports
public record AttendanceRow(int UserId, string FullName, string Email, int? CourseId, string Subject,
    int SessionsAttended, int SessionsCompleted, int TotalSessions, DateTime? LastWatchedAt);
public record PlaybackTokenResponse(string StreamUrl, DateTime ExpiresAt, int LastPositionSeconds, int[][] WatchedRanges);
public record ProgressRequest([Required, MaxLength(500)] int[][] Ranges, [Range(0, int.MaxValue)] int LastPositionSeconds);
public record ProgressResponse(int[][] WatchedRanges, int WatchedSeconds, int LastPositionSeconds, bool Completed);

// Assignment
public record AnswerInput(int QuestionId, [StringLength(20000)] string? AnswerText, [MaxLength(100)] int[]? OptionIds);
public record AnswersRequest([Required, MaxLength(200)] List<AnswerInput> Answers);
public record OptionView(int OptionId, string OptionText);
public record QuestionView(int QuestionId, string QuestionText, string QuestionType, decimal Marks, bool IsRequired,
    IReadOnlyList<OptionView> Options, string? AnswerText, IReadOnlyList<int> SelectedOptionIds);
public record AssignmentView(int AssignmentId, string Title, string? Instructions, int AttemptsUsed, int AttemptsAllowed,
    bool CanAnswer, int? DraftSubmissionId, IReadOnlyList<QuestionView> Questions);
/// <summary>One started course on the learner's assignments page. Assignment fields are null until one is published.</summary>
public record MyAssignment(int CourseId, string CourseTitle, int CompletedSessions, int MinSessionsRequired,
    bool IsUnlocked, int? AssignmentId, string? Title, string Status, int AttemptsUsed, int AttemptsAllowed,
    bool CanAnswer, int? LastSubmissionId);

// Allocations
public record AllocatableAssignment(int AssignmentId, string CourseTitle, string Title, int AllocatedCount);
public record AllocationRow(int UserId, string FullName, string Email, bool IsAllocated, string? Status);
public record AllocateRequest([Required, MinLength(1), MaxLength(1000)] List<int> UserIds);

// Submissions
public record SubmissionSummary(int SubmissionId, int UserId, string FullName, string CourseTitle, string AssignmentTitle,
    int AttemptNo, string Status, DateTime? SubmittedAt, decimal? TotalScore, decimal? PassMarks);
public record AnswerView(long AnswerId, int QuestionId, string QuestionText, decimal MaxMarks, string? AnswerText,
    IReadOnlyList<string> SelectedOptions, decimal? MarksAwarded, string? EvaluatorComment);
public record SubmissionDetail(SubmissionSummary Submission, IReadOnlyList<AnswerView> Answers);
public record AnswerScore(long AnswerId, [Range(0, 999.99)] decimal Marks, [StringLength(2000)] string? Comment);
public record EvaluationRequest([Required, MinLength(1)] List<AnswerScore> Answers);

// Admin
public record UserCreate([Required, StringLength(150)] string FullName, [Required, EmailAddress, StringLength(256)] string Email,
    [StringLength(128, MinimumLength = 10)] string? Password, [Required, MinLength(1)] string[] Roles);
public record UserUpdate([Required, StringLength(150)] string FullName, bool IsActive, [Required, MinLength(1)] string[] Roles);
public record UserRow(int UserId, string FullName, string Email, bool IsActive, IReadOnlyList<string> Roles);
public record ImportResult(int Created, IReadOnlyList<string> Errors);
public record CourseInput([Required, StringLength(200)] string Title, [StringLength(2000)] string? Description,
    [Range(2, 1000)] int MinSessionsRequired = 2, [Range(1, 100)] byte CompletionThresholdPercent = 90, string Status = "Draft");
public record SessionInput([Range(1, int.MaxValue)] int CourseId, [Required, StringLength(200)] string Title,
    [StringLength(2000)] string? Description, [Required, StringLength(500)] string DriveFile,
    [Range(1, 86400)] int DurationSeconds, int SortOrder = 0, bool IsActive = true);
public record AssignmentInput([Range(1, int.MaxValue)] int CourseId, [Required, StringLength(200)] string Title, string? Instructions,
    [Range(1, 100)] int MaxAttempts = 1, [Range(0, 99999)] decimal? PassMarks = null, string Status = "Draft");
public record OptionInput(int? OptionId, [Required, StringLength(1000)] string OptionText, bool IsCorrect);
public record QuestionInput([Range(1, int.MaxValue)] int AssignmentId, [Required, StringLength(2000)] string QuestionText,
    [Required] string QuestionType, [Range(0, 999.99)] decimal Marks, bool IsRequired = true, int SortOrder = 0,
    bool IsActive = true, List<OptionInput>? Options = null);
public record EnrollRequest([Range(1, int.MaxValue)] int CourseId, [Required, MinLength(1), MaxLength(1000)] int[] UserIds);
public record EnrollmentUpdate([Range(0, 100)] int ExtraAttempts);
public record ProgressReportRow(int UserId, string FullName, string Email, int CourseId, string CourseTitle,
    int TotalSessions, int CompletedSessions, bool AssignmentUnlocked, string AssignmentStatus, DateTime EnrolledAt);
