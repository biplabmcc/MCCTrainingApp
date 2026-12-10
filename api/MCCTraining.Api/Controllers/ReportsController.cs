using MCCTraining.Api.Data;
using MCCTraining.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace MCCTraining.Api.Controllers;

/// <summary>Add ?format=csv to download. Dates are UTC; "to" is inclusive.</summary>
[ApiController, Route("api/v1/admin/reports"), Authorize(Roles = RoleNames.Admin)]
public class ReportsController(AppDbContext db, CourseProgressService progress, SubmissionService submissions) : ControllerBase
{
    [HttpGet("progress")]
    public async Task<IActionResult> Progress(int? courseId, int? userId, DateOnly? from, DateOnly? to, string? status, string? format)
    {
        var (start, end) = Window(from, to);
        var rows = (await progress.GetAsync(userId, courseId))
            .Where(r => (start == null || r.EnrolledAt >= start) && (end == null || r.EnrolledAt < end)
                        && (status == null || r.AssignmentStatus.Equals(status, StringComparison.OrdinalIgnoreCase)));
        return Output(rows, format, "progress");
    }

    [HttpGet("submissions")]
    public async Task<IActionResult> Submissions(int? courseId, int? userId, DateOnly? from, DateOnly? to, string? status, string? format)
    {
        var (start, end) = Window(from, to);
        var query = db.Submissions.Where(s => s.Status != SubmissionStatus.Draft
            && (userId == null || s.UserId == userId) && (status == null || s.Status == status)
            && (start == null || s.SubmittedAt >= start) && (end == null || s.SubmittedAt < end)
            && (courseId == null || db.Assignments.Any(a => a.AssignmentId == s.AssignmentId && a.CourseId == courseId)));
        return Output(await submissions.Summaries(query).ToListAsync(), format, "submissions");
    }

    private static (DateTime?, DateTime?) Window(DateOnly? from, DateOnly? to) =>
        (from?.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc), to?.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc));

    private IActionResult Output<T>(IEnumerable<T> rows, string? format, string name) =>
        string.Equals(format, "csv", StringComparison.OrdinalIgnoreCase)
            ? File(Csv.Write(rows), "text/csv", $"{name}-{DateTime.UtcNow:yyyyMMdd}.csv")
            : Ok(rows);
}
