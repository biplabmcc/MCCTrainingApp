using MCCTraining.Api.Data;
using MCCTraining.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace MCCTraining.Api.Controllers;

[ApiController, Route("api/v1"), Authorize]
public class AssignmentsController(AppDbContext db, SubmissionService submissions, CourseProgressService progress) : ControllerBase
{
    /// <summary>The caller's allocated assignments, plus started courses that have none allocated to them.</summary>
    [HttpGet("assignments")]
    public async Task<IEnumerable<MyAssignment>> Mine()
    {
        var userId = User.UserId();
        var watched = (await (
            from p in db.SessionProgress.Where(p => p.UserId == userId && p.WatchedSeconds > 0)
            join s in db.Sessions on p.SessionId equals s.SessionId
            select s.CourseId).Distinct().ToListAsync()).ToHashSet();
        var courses = await db.Courses.Where(c => c.Status == PublishStatus.Published).ToDictionaryAsync(c => c.CourseId);
        var allocated = db.AssignmentAllocations.Where(x => x.UserId == userId && x.IsActive).Select(x => x.AssignmentId);
        var assignments = (await db.Assignments
            .Where(a => a.Status == PublishStatus.Published && allocated.Contains(a.AssignmentId))
            .OrderBy(a => a.AssignmentId).ToListAsync()).ToLookup(a => a.CourseId);
        var attempts = await db.Submissions.Where(s => s.UserId == userId).ToListAsync();
        var extra = await db.Enrollments.Where(e => e.UserId == userId)
            .ToDictionaryAsync(e => e.CourseId, e => e.ExtraAttempts);

        // "Started" means the same here as on My learning. An allocation shows even before the course is started.
        return (await progress.GetAsync(userId, null))
            .Where(r => courses.ContainsKey(r.CourseId) &&
                        (assignments[r.CourseId].Any() || watched.Contains(r.CourseId) || r.CompletedSessions > 0 ||
                         r.AssignmentStatus != "NotStarted"))
            .Select(r =>
            {
                var assignment = assignments[r.CourseId].FirstOrDefault();
                var mine = attempts.Where(s => s.AssignmentId == assignment?.AssignmentId)
                    .OrderByDescending(s => s.AttemptNo).ToList();
                var allowed = assignment is null ? 0 : assignment.MaxAttempts + extra[r.CourseId];
                var draft = mine.Any(s => s.Status == SubmissionStatus.Draft);
                return new MyAssignment(r.CourseId, r.CourseTitle, r.CompletedSessions,
                    courses[r.CourseId].MinSessionsRequired, r.AssignmentUnlocked,
                    assignment?.AssignmentId, assignment?.Title,
                    mine.FirstOrDefault()?.Status ?? "NotStarted",
                    mine.Count(s => s.Status != SubmissionStatus.Draft), allowed,
                    assignment is not null && r.AssignmentUnlocked && (draft || mine.Count < allowed),
                    mine.FirstOrDefault(s => s.Status != SubmissionStatus.Draft)?.SubmissionId);
            })
            .ToList();
    }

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
        if (!await db.AssignmentAllocations.AnyAsync(x =>
                x.UserId == userId && x.AssignmentId == assignment.AssignmentId && x.IsActive))
            throw new ApiException(403, "This assignment has not been allocated to you. Please contact your administrator.");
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
