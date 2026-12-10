using MCCTraining.Api.Data;
using MCCTraining.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace MCCTraining.Api.Controllers;

[ApiController, Route("api/v1"), Authorize]
public class AssignmentsController(AppDbContext db, SubmissionService submissions, CourseProgressService progress) : ControllerBase
{
    [HttpGet("courses/{courseId:int}/assignment")]
    public async Task<AssignmentView> Get(int courseId)
    {
        var userId = User.UserId();
        var row = (await progress.GetAsync(userId, courseId)).FirstOrDefault();
        var assignment = await (from a in db.Assignments
                                join c in db.Courses on a.CourseId equals c.CourseId
                                where a.CourseId == courseId && a.Status == PublishStatus.Published
                                      && c.Status == PublishStatus.Published
                                select a).FirstOrDefaultAsync();
        if (row is null || assignment is null) throw ApiException.NotFound("Assignment");
        if (!row.AssignmentUnlocked) throw new ApiException(403, "Assignment is locked. Complete the required sessions first.");

        var attempts = await db.Submissions.Where(s => s.UserId == userId && s.AssignmentId == assignment.AssignmentId).ToListAsync();
        var draft = attempts.FirstOrDefault(s => s.Status == SubmissionStatus.Draft);
        var extra = await db.Enrollments.Where(e => e.UserId == userId && e.CourseId == courseId)
            .Select(e => e.ExtraAttempts).SingleAsync();
        var allowed = assignment.MaxAttempts + extra;

        var questions = await db.Questions.Where(q => q.AssignmentId == assignment.AssignmentId && q.IsActive)
            .OrderBy(q => q.SortOrder).ThenBy(q => q.QuestionId).ToListAsync();
        var ids = questions.Select(q => q.QuestionId).ToList();
        var options = await db.QuestionOptions.Where(o => ids.Contains(o.QuestionId) && o.IsActive)
            .OrderBy(o => o.SortOrder).ThenBy(o => o.OptionId).ToListAsync();
        var draftId = draft?.SubmissionId ?? 0;
        var answers = await db.SubmissionAnswers.Where(a => a.SubmissionId == draftId).ToDictionaryAsync(a => a.QuestionId);
        var answerIds = answers.Values.Select(a => a.AnswerId).ToList();
        var selected = await db.SubmissionAnswerOptions.Where(o => answerIds.Contains(o.AnswerId)).ToListAsync();

        // Answer keys (IsCorrect) are never sent to the learner.
        return new AssignmentView(assignment.AssignmentId, assignment.Title, assignment.Instructions,
            attempts.Count(s => s.Status != SubmissionStatus.Draft), allowed, draft != null || attempts.Count < allowed,
            draft?.SubmissionId,
            questions.Select(q => new QuestionView(q.QuestionId, q.QuestionText, q.QuestionType, q.Marks, q.IsRequired,
                options.Where(o => o.QuestionId == q.QuestionId).Select(o => new OptionView(o.OptionId, o.OptionText)).ToList(),
                answers.GetValueOrDefault(q.QuestionId)?.AnswerText,
                selected.Where(s => s.QuestionId == q.QuestionId).Select(s => s.OptionId).ToList())).ToList());
    }

    [HttpPut("assignments/{id:int}/draft")]
    public async Task<IActionResult> SaveDraft(int id, AnswersRequest request)
    {
        var submissionId = await submissions.StartAttemptAsync(User.UserId(), id); // enforces unlock and attempt limit
        await submissions.SaveDraftAsync(submissionId, id, request.Answers);
        return Ok(new { submissionId, savedAt = DateTime.UtcNow });
    }

    /// <summary>Submits the open draft, after saving any answers sent with the request.</summary>
    [HttpPost("assignments/{id:int}/submit")]
    public async Task<IActionResult> Submit(int id, AnswersRequest request)
    {
        var userId = User.UserId();
        var draft = await submissions.FindDraftAsync(userId, id);
        // An empty request without a draft is a repeated click, not a new attempt.
        if (draft is null && request.Answers.Count == 0) throw new ApiException(409, "There is nothing to submit.");

        var submissionId = await submissions.StartAttemptAsync(userId, id);
        if (request.Answers.Count > 0) await submissions.SaveDraftAsync(submissionId, id, request.Answers);
        await submissions.SubmitAsync(userId, submissionId);
        return Ok(new { submissionId });
    }
}
