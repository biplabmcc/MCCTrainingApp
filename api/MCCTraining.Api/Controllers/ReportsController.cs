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

    /// <summary>
    /// What each user attended: any viewing of a session counts, including sessions retired since.
    /// Dates apply to when a session was last watched, as no daily viewing history is kept.
    /// Active users with nothing to show are listed too.
    /// </summary>
    [HttpGet("attendance")]
    public async Task<IActionResult> Attendance(int? courseId, int? userId, DateOnly? from, DateOnly? to, string? format)
    {
        var (start, end) = Window(from, to);
        var attended = (await (
            from p in db.SessionProgress
            join s in db.Sessions on p.SessionId equals s.SessionId
            join c in db.Courses on s.CourseId equals c.CourseId
            where p.WatchedSeconds > 0 && (userId == null || p.UserId == userId)
                && (courseId == null || c.CourseId == courseId)
                && (start == null || p.UpdatedAt >= start) && (end == null || p.UpdatedAt < end)
            group new { p, s.IsActive } by new { p.UserId, c.CourseId, c.Title } into g
            select new
            {
                g.Key.UserId, g.Key.CourseId, g.Key.Title, Sessions = g.Count(),
                Completed = g.Sum(x => x.p.CompletedAt != null ? 1 : 0), Last = g.Max(x => x.p.UpdatedAt),
                Retired = g.Sum(x => x.IsActive ? 0 : 1),
            }).ToListAsync()).ToLookup(a => a.UserId);
        var totals = await db.Sessions.Where(s => s.IsActive).GroupBy(s => s.CourseId)
            .ToDictionaryAsync(g => g.Key, g => g.Count());
        var users = await db.Users.Where(u => userId == null || u.UserId == userId)
            .OrderBy(u => u.FullName).ThenBy(u => u.UserId)
            .Select(u => new { u.UserId, u.FullName, u.Email, u.IsActive }).ToListAsync();

        var nothing = start == null && end == null ? "No training watched" : "No training last watched in these dates";
        // Deactivated users stay in the report only for what they actually attended.
        var rows = users.SelectMany(u => attended[u.UserId].Any()
            ? attended[u.UserId].OrderBy(a => a.Title).Select(a => new AttendanceRow(u.UserId, u.FullName, u.Email,
                a.CourseId, a.Title, a.Sessions, a.Completed, totals.GetValueOrDefault(a.CourseId) + a.Retired, a.Last))
            : u.IsActive ? [new AttendanceRow(u.UserId, u.FullName, u.Email, null, nothing, 0, 0, 0, null)] : []);
        return Output(rows, format, "attendance");
    }

    private static (DateTime?, DateTime?) Window(DateOnly? from, DateOnly? to)
    {
        if (from > to) throw new ApiException(400, "The From date is after the To date. Choose an earlier From date or a later To date.");
        return (from?.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc), to?.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc));
    }

    private IActionResult Output<T>(IEnumerable<T> rows, string? format, string name) =>
        string.Equals(format, "csv", StringComparison.OrdinalIgnoreCase)
            ? File(Csv.Write(rows), "text/csv", $"{name}-{DateTime.UtcNow:yyyyMMdd}.csv")
            : Ok(rows);
}
