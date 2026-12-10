using MCCTraining.Api.Data;
using MCCTraining.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace MCCTraining.Api.Controllers;

/// <summary>Courses, sessions, assignments, questions and enrolments.</summary>
[ApiController, Route("api/v1/admin"), Authorize(Roles = RoleNames.Admin)]
public class AdminContentController(AppDbContext db, AuditService audit, IVideoSource video) : ControllerBase
{
    // ---------- Courses ----------
    [HttpGet("courses")]
    public Task<List<Course>> Courses() => db.Courses.OrderBy(c => c.Title).ToListAsync();

    [HttpGet("courses/{id:int}")]
    public Task<Course> Course(int id) => Find(db.Courses, id, "Course");

    [HttpPost("courses")]
    public async Task<IActionResult> CreateCourse(CourseInput input)
    {
        if (input.Status != PublishStatus.Draft) throw new ApiException(400, "Create the course as Draft, add sessions, then publish.");
        var course = new Course { CreatedBy = User.UserId() };
        Apply(course, input);
        return await SaveNew(course, "Course", () => course.CourseId);
    }

    [HttpPut("courses/{id:int}")]
    public async Task<IActionResult> UpdateCourse(int id, CourseInput input)
    {
        var course = await Find(db.Courses, id, "Course");
        RequireStatus(input.Status);
        if (input.Status == PublishStatus.Published &&
            await db.Sessions.CountAsync(s => s.CourseId == id && s.IsActive) < input.MinSessionsRequired)
            throw new ApiException(409, "A published course needs at least the required number of active sessions.");
        Apply(course, input);
        return await SaveChange("Update", "Course", id);
    }

    [HttpDelete("courses/{id:int}")]
    public async Task<IActionResult> ArchiveCourse(int id)
    {
        (await Find(db.Courses, id, "Course")).Status = PublishStatus.Archived;
        return await SaveChange("Archive", "Course", id);
    }

    // ---------- Sessions ----------
    [HttpGet("sessions")]
    public Task<List<Session>> Sessions([FromQuery] int courseId) =>
        db.Sessions.Where(s => s.CourseId == courseId).OrderBy(s => s.SortOrder).ThenBy(s => s.SessionId).ToListAsync();

    [HttpPost("sessions")]
    public async Task<IActionResult> CreateSession(SessionInput input, CancellationToken ct)
    {
        await Find(db.Courses, input.CourseId, "Course");
        var session = new Session { CourseId = input.CourseId };
        await Apply(session, input, ct);
        return await SaveNew(session, "Session", () => session.SessionId);
    }

    [HttpPut("sessions/{id:int}")]
    public async Task<IActionResult> UpdateSession(int id, SessionInput input, CancellationToken ct)
    {
        var session = await Find(db.Sessions, id, "Session");
        if (session.CourseId != input.CourseId) throw new ApiException(400, "A session cannot be moved to another course.");
        await Apply(session, input, ct);
        return await SaveChange("Update", "Session", id);
    }

    [HttpDelete("sessions/{id:int}")]
    public async Task<IActionResult> DeactivateSession(int id)
    {
        (await Find(db.Sessions, id, "Session")).IsActive = false;
        return await SaveChange("Deactivate", "Session", id);
    }

    // ---------- Assignments (one per course) ----------
    [HttpGet("assignments")]
    public Task<List<Assignment>> Assignments([FromQuery] int? courseId) =>
        db.Assignments.Where(a => courseId == null || a.CourseId == courseId).OrderBy(a => a.Title).ToListAsync();

    [HttpPost("assignments")]
    public async Task<IActionResult> CreateAssignment(AssignmentInput input)
    {
        if (input.Status != PublishStatus.Draft)
            throw new ApiException(400, "Create the assignment as Draft, add questions, then publish.");
        await Find(db.Courses, input.CourseId, "Course");
        var assignment = new Assignment { CourseId = input.CourseId };
        Apply(assignment, input);
        return await SaveNew(assignment, "Assignment", () => assignment.AssignmentId);
    }

    [HttpPut("assignments/{id:int}")]
    public async Task<IActionResult> UpdateAssignment(int id, AssignmentInput input)
    {
        var assignment = await Find(db.Assignments, id, "Assignment");
        RequireStatus(input.Status);
        if (input.Status == PublishStatus.Published && !await db.Questions.AnyAsync(q => q.AssignmentId == id && q.IsActive))
            throw new ApiException(409, "Add at least one question before publishing.");
        Apply(assignment, input);
        return await SaveChange("Update", "Assignment", id);
    }

    // ---------- Questions ----------
    [HttpGet("questions")]
    public async Task<IActionResult> Questions([FromQuery] int assignmentId)
    {
        var questions = await db.Questions.Where(q => q.AssignmentId == assignmentId)
            .OrderBy(q => q.SortOrder).ThenBy(q => q.QuestionId).ToListAsync();
        var ids = questions.Select(q => q.QuestionId).ToList();
        var options = await db.QuestionOptions.Where(o => ids.Contains(o.QuestionId) && o.IsActive)
            .OrderBy(o => o.SortOrder).ToListAsync();
        return Ok(questions.Select(q => new
        {
            q.QuestionId, q.AssignmentId, q.QuestionText, q.QuestionType, q.Marks, q.IsRequired, q.SortOrder, q.IsActive,
            Options = options.Where(o => o.QuestionId == q.QuestionId).Select(o => new { o.OptionId, o.OptionText, o.IsCorrect })
        }));
    }

    [HttpPost("questions")]
    public async Task<IActionResult> CreateQuestion(QuestionInput input)
    {
        ValidateQuestion(input);
        await Find(db.Assignments, input.AssignmentId, "Assignment");
        await using var tx = await db.Database.BeginTransactionAsync();
        var question = new Question { AssignmentId = input.AssignmentId, QuestionType = input.QuestionType };
        Apply(question, input);
        db.Questions.Add(question);
        await db.SaveChangesAsync();
        await SyncOptionsAsync(question.QuestionId, input);
        audit.Add("Create", "Question", question.QuestionId);
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return StatusCode(201, new { id = question.QuestionId });
    }

    /// <summary>Submitted answers keep their own snapshot, so edits never alter history.</summary>
    [HttpPut("questions/{id:int}")]
    public async Task<IActionResult> UpdateQuestion(int id, QuestionInput input)
    {
        ValidateQuestion(input);
        var question = await Find(db.Questions, id, "Question");
        if (question.AssignmentId != input.AssignmentId || question.QuestionType != input.QuestionType)
            throw new ApiException(400, "Assignment and type cannot change. Deactivate this question and add a new one.");
        await using var tx = await db.Database.BeginTransactionAsync();
        Apply(question, input);
        await SyncOptionsAsync(id, input);
        audit.Add("Update", "Question", id);
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return NoContent();
    }

    [HttpDelete("questions/{id:int}")]
    public async Task<IActionResult> DeactivateQuestion(int id)
    {
        (await Find(db.Questions, id, "Question")).IsActive = false;
        return await SaveChange("Deactivate", "Question", id);
    }

    // ---------- Enrolments ----------
    [HttpGet("enrollments")]
    public async Task<IActionResult> Enrollments([FromQuery] int courseId) => Ok(await (
        from e in db.Enrollments
        join u in db.Users on e.UserId equals u.UserId
        where e.CourseId == courseId
        orderby u.FullName
        select new { e.EnrollmentId, e.UserId, u.FullName, u.Email, e.CourseId, e.ExtraAttempts, e.EnrolledAt }).ToListAsync());

    [HttpPost("enrollments")]
    public async Task<IActionResult> Enroll(EnrollRequest input)
    {
        await Find(db.Courses, input.CourseId, "Course");
        var ids = input.UserIds.Distinct().ToList();
        if (await db.Users.CountAsync(u => ids.Contains(u.UserId) && u.IsActive) != ids.Count)
            throw new ApiException(400, "One or more users do not exist or are inactive.");
        var already = await db.Enrollments.Where(e => e.CourseId == input.CourseId && ids.Contains(e.UserId))
            .Select(e => e.UserId).ToListAsync();
        var added = ids.Except(already).Select(u => new Enrollment { CourseId = input.CourseId, UserId = u }).ToList();
        db.Enrollments.AddRange(added);
        audit.Add("Enroll", "Course", input.CourseId);
        await db.SaveChangesAsync();
        return Ok(new { added = added.Count, alreadyEnrolled = already.Count });
    }

    /// <summary>Grants extra attempts to one learner.</summary>
    [HttpPut("enrollments/{id:int}")]
    public async Task<IActionResult> UpdateEnrollment(int id, EnrollmentUpdate input)
    {
        (await Find(db.Enrollments, id, "Enrolment")).ExtraAttempts = input.ExtraAttempts;
        return await SaveChange("Update", "Enrollment", id);
    }

    [HttpDelete("enrollments/{id:int}")]
    public async Task<IActionResult> Unenroll(int id)
    {
        db.Enrollments.Remove(await Find(db.Enrollments, id, "Enrolment"));
        return await SaveChange("Delete", "Enrollment", id);
    }

    // ---------- Helpers ----------
    private static async Task<T> Find<T>(DbSet<T> set, int id, string name) where T : class =>
        await set.FindAsync(id) ?? throw ApiException.NotFound(name);

    private async Task<IActionResult> SaveNew<T>(T entity, string name, Func<int> id) where T : class
    {
        await using var tx = await db.Database.BeginTransactionAsync();
        db.Add(entity);
        await db.SaveChangesAsync();
        audit.Add("Create", name, id());
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return StatusCode(201, new { id = id() });
    }

    private async Task<IActionResult> SaveChange(string action, string name, int id)
    {
        audit.Add(action, name, id);
        await db.SaveChangesAsync();
        return NoContent();
    }

    private static void RequireStatus(string status)
    {
        if (!PublishStatus.All.Contains(status)) throw new ApiException(400, "Status must be Draft, Published or Archived.");
    }

    private static void Apply(Course c, CourseInput i)
    {
        c.Title = i.Title.Trim(); c.Description = i.Description; c.Status = i.Status;
        c.MinSessionsRequired = i.MinSessionsRequired; c.CompletionThresholdPercent = i.CompletionThresholdPercent;
    }

    private async Task Apply(Session s, SessionInput i, CancellationToken ct)
    {
        var fileId = DriveFileIds.Parse(i.DriveFile);
        if (fileId != s.DriveFileId && await video.ValidateAsync(fileId, ct) is { } problem) throw new ApiException(400, problem);
        s.DriveFileId = fileId; s.Title = i.Title.Trim(); s.Description = i.Description;
        s.DurationSeconds = i.DurationSeconds; s.SortOrder = i.SortOrder; s.IsActive = i.IsActive;
    }

    private static void Apply(Assignment a, AssignmentInput i)
    {
        a.Title = i.Title.Trim(); a.Instructions = i.Instructions; a.MaxAttempts = i.MaxAttempts;
        a.PassMarks = i.PassMarks; a.Status = i.Status;
    }

    private static void Apply(Question q, QuestionInput i)
    {
        q.QuestionText = i.QuestionText.Trim(); q.Marks = i.Marks; q.IsRequired = i.IsRequired;
        q.SortOrder = i.SortOrder; q.IsActive = i.IsActive;
    }

    private static void ValidateQuestion(QuestionInput i)
    {
        if (!QuestionTypes.All.Contains(i.QuestionType)) throw new ApiException(400, "Unknown question type.");
        var options = i.Options ?? [];
        if (!QuestionTypes.IsChoice(i.QuestionType))
        {
            if (options.Count > 0) throw new ApiException(400, "Text questions have no options.");
            return;
        }
        var correct = options.Count(o => o.IsCorrect);
        if (options.Count < 2 || correct < 1 || (i.QuestionType == QuestionTypes.Single && correct != 1))
            throw new ApiException(400, "Provide at least two options with a valid number of correct answers.");
    }

    private async Task SyncOptionsAsync(int questionId, QuestionInput input)
    {
        var existing = await db.QuestionOptions.Where(o => o.QuestionId == questionId && o.IsActive)
            .ToDictionaryAsync(o => o.OptionId);
        var kept = new HashSet<int>();
        var order = 0;
        foreach (var item in input.Options ?? [])
        {
            QuestionOption? option;
            if (item.OptionId is { } id)
            {
                if (!existing.TryGetValue(id, out option)) throw new ApiException(400, "An option does not belong to this question.");
                kept.Add(id);
            }
            else db.QuestionOptions.Add(option = new QuestionOption { QuestionId = questionId });
            option.OptionText = item.OptionText.Trim();
            option.IsCorrect = item.IsCorrect;
            option.SortOrder = ++order;
        }
        foreach (var removed in existing.Values.Where(o => !kept.Contains(o.OptionId))) removed.IsActive = false;
    }
}
