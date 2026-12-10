using System.Data;
using MCCTraining.Api.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace MCCTraining.Api.Services;

public class SubmissionService(AppDbContext db)
{
    public async Task<int> StartAttemptAsync(int userId, int assignmentId)
    {
        var id = new SqlParameter("@id", SqlDbType.Int) { Direction = ParameterDirection.Output };
        await db.Database.ExecuteSqlRawAsync("EXEC dbo.usp_StartAttempt @user, @assignment, @id OUTPUT",
            new SqlParameter("@user", userId), new SqlParameter("@assignment", assignmentId), id);
        return (int)id.Value;
    }

    public Task<int?> FindDraftAsync(int userId, int assignmentId) => db.Submissions
        .Where(s => s.UserId == userId && s.AssignmentId == assignmentId && s.Status == SubmissionStatus.Draft)
        .Select(s => (int?)s.SubmissionId).FirstOrDefaultAsync();

    public async Task SaveDraftAsync(int submissionId, int assignmentId, IReadOnlyList<AnswerInput> inputs)
    {
        if (inputs.Select(a => a.QuestionId).Distinct().Count() != inputs.Count)
            throw new ApiException(400, "Each question can appear only once.");

        await using var tx = await db.Database.BeginTransactionAsync();
        // Lock the draft so it cannot be submitted while answers are being written.
        var locked = await db.Database.SqlQuery<int>(
            $"SELECT SubmissionId AS Value FROM dbo.Submissions WITH (UPDLOCK, HOLDLOCK) WHERE SubmissionId = {submissionId} AND Status = 'Draft'")
            .ToListAsync();
        if (locked.Count == 0) throw new ApiException(409, "This attempt has already been submitted.");

        var ids = inputs.Select(a => a.QuestionId).ToList();
        var questions = await db.Questions.Where(q => q.AssignmentId == assignmentId && q.IsActive && ids.Contains(q.QuestionId))
            .ToDictionaryAsync(q => q.QuestionId);
        if (questions.Count != ids.Count) throw new ApiException(400, "A question does not belong to this assignment.");
        var options = await db.QuestionOptions.Where(o => ids.Contains(o.QuestionId) && o.IsActive).ToDictionaryAsync(o => o.OptionId);
        var existing = await db.SubmissionAnswers.Where(a => a.SubmissionId == submissionId && ids.Contains(a.QuestionId))
            .ToDictionaryAsync(a => a.QuestionId);
        var answerIds = existing.Values.Select(a => a.AnswerId).ToList();
        await db.SubmissionAnswerOptions.Where(o => answerIds.Contains(o.AnswerId)).ExecuteDeleteAsync();

        var selections = new List<(SubmissionAnswer Answer, int[] OptionIds)>();
        foreach (var input in inputs)
        {
            var q = questions[input.QuestionId];
            var chosen = (input.OptionIds ?? []).Distinct().ToArray();
            var choice = QuestionTypes.IsChoice(q.QuestionType);
            if (!choice && chosen.Length > 0) throw new ApiException(400, "A text question cannot have selected options.");
            if (q.QuestionType == QuestionTypes.Single && chosen.Length > 1) throw new ApiException(400, "Select only one option.");
            if (chosen.Any(o => !options.TryGetValue(o, out var opt) || opt.QuestionId != q.QuestionId))
                throw new ApiException(400, "An option does not belong to its question.");

            if (!existing.TryGetValue(q.QuestionId, out var answer))
                db.SubmissionAnswers.Add(answer = new SubmissionAnswer
                {
                    SubmissionId = submissionId, AssignmentId = assignmentId, QuestionId = q.QuestionId
                });
            answer.QuestionTextSnapshot = q.QuestionText;
            answer.MaxMarksSnapshot = q.Marks;
            answer.AnswerText = choice ? null : input.AnswerText;
            selections.Add((answer, chosen));
        }
        await db.SaveChangesAsync();

        db.SubmissionAnswerOptions.AddRange(selections.SelectMany(s => s.OptionIds.Select(o => new SubmissionAnswerOption
        {
            AnswerId = s.Answer.AnswerId, QuestionId = s.Answer.QuestionId, OptionId = o, OptionTextSnapshot = options[o].OptionText
        })));
        await db.SaveChangesAsync();
        await tx.CommitAsync();
    }

    public async Task SubmitAsync(int userId, int submissionId)
    {
        // Drop draft selections for options or questions that an administrator has since removed.
        await db.Database.ExecuteSqlAsync($"""
            DELETE so FROM dbo.SubmissionAnswerOptions so
            JOIN dbo.SubmissionAnswers a ON a.AnswerId = so.AnswerId
            JOIN dbo.Submissions s ON s.SubmissionId = a.SubmissionId
            JOIN dbo.Questions q ON q.QuestionId = a.QuestionId
            JOIN dbo.QuestionOptions o ON o.OptionId = so.OptionId
            WHERE s.SubmissionId = {submissionId} AND s.UserId = {userId} AND s.Status = 'Draft'
              AND (o.IsActive = 0 OR q.IsActive = 0);
            DELETE a FROM dbo.SubmissionAnswers a
            JOIN dbo.Submissions s ON s.SubmissionId = a.SubmissionId
            JOIN dbo.Questions q ON q.QuestionId = a.QuestionId
            WHERE s.SubmissionId = {submissionId} AND s.UserId = {userId} AND s.Status = 'Draft' AND q.IsActive = 0;
            """);
        await db.Database.ExecuteSqlAsync($"EXEC dbo.usp_SubmitAssignment {userId}, {submissionId}");
    }

    public IQueryable<SubmissionSummary> Summaries(IQueryable<Submission> source) =>
        from s in source
        join u in db.Users on s.UserId equals u.UserId
        join a in db.Assignments on s.AssignmentId equals a.AssignmentId
        join c in db.Courses on a.CourseId equals c.CourseId
        orderby s.SubmittedAt descending, s.SubmissionId descending
        select new SubmissionSummary(s.SubmissionId, s.UserId, u.FullName, c.Title, a.Title, s.AttemptNo, s.Status,
            s.SubmittedAt, s.TotalScore, a.PassMarks);
}

public class CourseProgressService(AppDbContext db)
{
    /// <summary>Progress for enrolments, optionally filtered by user and course.</summary>
    public async Task<List<ProgressReportRow>> GetAsync(int? userId, int? courseId)
    {
        var rows = await (
            from e in db.Enrollments
            join u in db.Users on e.UserId equals u.UserId
            join c in db.Courses on e.CourseId equals c.CourseId
            where (userId == null || e.UserId == userId) && (courseId == null || e.CourseId == courseId)
            select new
            {
                e.UserId, u.FullName, u.Email, e.CourseId, c.Title, c.MinSessionsRequired, e.EnrolledAt,
                Total = db.Sessions.Count(s => s.CourseId == c.CourseId && s.IsActive),
                Done = db.Sessions.Count(s => s.CourseId == c.CourseId && s.IsActive &&
                    db.SessionProgress.Any(p => p.SessionId == s.SessionId && p.UserId == e.UserId && p.CompletedAt != null)),
                Latest = db.Submissions.Where(s => s.UserId == e.UserId &&
                        db.Assignments.Any(a => a.AssignmentId == s.AssignmentId && a.CourseId == c.CourseId))
                    .OrderByDescending(s => s.AttemptNo).Select(s => s.Status).FirstOrDefault()
            }).ToListAsync();

        return rows.Select(r => new ProgressReportRow(r.UserId, r.FullName, r.Email, r.CourseId, r.Title, r.Total, r.Done,
                r.Done >= r.MinSessionsRequired, r.Latest ?? "NotStarted", r.EnrolledAt))
            .OrderBy(r => r.CourseTitle).ThenBy(r => r.FullName).ToList();
    }
}
