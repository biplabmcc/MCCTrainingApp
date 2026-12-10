using System.Data;
using MCCTraining.Api.Data;
using MCCTraining.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace MCCTraining.Api.Controllers;

[ApiController, Route("api/v1/submissions"), Authorize]
public class SubmissionsController(AppDbContext db, SubmissionService submissions, AuditService audit) : ControllerBase
{
    private bool IsStaff => User.IsInRole(RoleNames.Admin) || User.IsInRole(RoleNames.Evaluator);

    [HttpGet("mine")]
    public async Task<IEnumerable<SubmissionSummary>> Mine()
    {
        var userId = User.UserId();
        var list = await submissions.Summaries(
            db.Submissions.Where(s => s.UserId == userId && s.Status != SubmissionStatus.Draft)).ToListAsync();
        return list.Select(Published);
    }

    [HttpGet("pending"), Authorize(Roles = RoleNames.Staff)]
    public async Task<IEnumerable<SubmissionSummary>> Pending() =>
        await submissions.Summaries(db.Submissions.Where(s => s.Status == SubmissionStatus.Submitted)).ToListAsync();

    [HttpGet("{id:int}")]
    public async Task<SubmissionDetail> Get(int id)
    {
        var userId = User.UserId();
        var staff = IsStaff;
        // 404 rather than 403, so submission IDs of other learners are not confirmed.
        var summary = await submissions.Summaries(db.Submissions.Where(s => s.SubmissionId == id
                          && s.Status != SubmissionStatus.Draft && (staff || s.UserId == userId))).FirstOrDefaultAsync()
                      ?? throw ApiException.NotFound("Submission");

        var answers = await (from a in db.SubmissionAnswers
                             join q in db.Questions on a.QuestionId equals q.QuestionId
                             where a.SubmissionId == id
                             orderby q.SortOrder, q.QuestionId
                             select a).ToListAsync();
        var answerIds = answers.Select(a => a.AnswerId).ToList();
        var options = await db.SubmissionAnswerOptions.Where(o => answerIds.Contains(o.AnswerId)).ToListAsync();
        var showResult = staff || summary.Status == SubmissionStatus.Evaluated;

        return new SubmissionDetail(staff ? summary : Published(summary), answers.Select(a => new AnswerView(a.AnswerId,
            a.QuestionId, a.QuestionTextSnapshot, a.MaxMarksSnapshot, a.AnswerText,
            options.Where(o => o.AnswerId == a.AnswerId).Select(o => o.OptionTextSnapshot).ToList(),
            showResult ? a.MarksAwarded : null, showResult ? a.EvaluatorComment : null)).ToList());
    }

    /// <summary>Scores may be saved in parts. The result is published once every answer has marks.</summary>
    [HttpPut("{id:int}/evaluation"), Authorize(Roles = RoleNames.Staff)]
    public async Task<IActionResult> Evaluate(int id, EvaluationRequest request)
    {
        var userId = User.UserId();
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        var submission = await db.Submissions.FirstOrDefaultAsync(s => s.SubmissionId == id)
                         ?? throw ApiException.NotFound("Submission");
        if (submission.Status == SubmissionStatus.Draft) throw new ApiException(409, "A draft cannot be evaluated.");
        if (submission.UserId == userId) throw new ApiException(403, "You cannot evaluate your own submission.");

        var answers = await db.SubmissionAnswers.Where(a => a.SubmissionId == id).ToDictionaryAsync(a => a.AnswerId);
        foreach (var score in request.Answers)
        {
            if (!answers.TryGetValue(score.AnswerId, out var answer))
                throw new ApiException(400, "An answer does not belong to this submission.");
            if (score.Marks > answer.MaxMarksSnapshot)
                throw new ApiException(400, $"Marks cannot exceed {answer.MaxMarksSnapshot}.");
            answer.MarksAwarded = score.Marks;
            answer.EvaluatorComment = score.Comment;
            answer.EvaluatedBy = userId;
            answer.EvaluatedAt = DateTime.UtcNow;
        }
        var complete = answers.Values.All(a => a.MarksAwarded != null);
        submission.Status = complete ? SubmissionStatus.Evaluated : SubmissionStatus.Submitted;
        submission.TotalScore = complete ? answers.Values.Sum(a => a.MarksAwarded) : null;
        audit.Add("Evaluate", "Submission", id);
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return Ok(new { submission.Status, submission.TotalScore });
    }

    private static SubmissionSummary Published(SubmissionSummary s) =>
        s.Status == SubmissionStatus.Evaluated ? s : s with { TotalScore = null };
}
