using System.Data;
using System.Text.Json;
using MCCTraining.Api.Data;
using MCCTraining.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace MCCTraining.Api.Controllers;

[ApiController, Route("api/v1"), Authorize]
public class LearningController(AppDbContext db, CourseProgressService progress, PlaybackTokens playback, IVideoSource video,
    IConfiguration config)
    : ControllerBase
{
    [HttpGet("courses")]
    public async Task<IEnumerable<CourseSummary>> Courses()
    {
        await EnrolInPublishedCoursesAsync();
        var published = await db.Courses.Where(c => c.Status == PublishStatus.Published).ToDictionaryAsync(c => c.CourseId);
        var userId = User.UserId();
        var watched = (await (
            from p in db.SessionProgress.Where(p => p.UserId == userId && p.WatchedSeconds > 0)
            join s in db.Sessions on p.SessionId equals s.SessionId
            select s.CourseId).Distinct().ToListAsync()).ToHashSet();
        return (await progress.GetAsync(userId, null)).Where(r => published.ContainsKey(r.CourseId))
            .Select(r => Summary(r, published[r.CourseId], watched.Contains(r.CourseId)));
    }

    [HttpGet("courses/{id:int}")]
    public async Task<CourseDetail> Course(int id)
    {
        await EnrolInPublishedCoursesAsync();
        var userId = User.UserId();
        var course = await db.Courses.FirstOrDefaultAsync(c => c.CourseId == id && c.Status == PublishStatus.Published);
        var row = (await progress.GetAsync(userId, id)).FirstOrDefault();
        if (course is null || row is null) throw ApiException.NotFound("Course");

        var sessions = await (
            from s in db.Sessions.Where(s => s.CourseId == id && s.IsActive)
            join p in db.SessionProgress.Where(p => p.UserId == userId) on s.SessionId equals p.SessionId into found
            from p in found.DefaultIfEmpty()
            orderby s.SortOrder, s.SessionId
            select new { s, p }).ToListAsync();
        var assignmentId = await db.Assignments.Where(a => a.CourseId == id && a.Status == PublishStatus.Published &&
                db.AssignmentAllocations.Any(x => x.AssignmentId == a.AssignmentId && x.UserId == userId && x.IsActive))
            .Select(a => (int?)a.AssignmentId).FirstOrDefaultAsync();

        return new CourseDetail(Summary(row, course, sessions.Any(x => x.p?.WatchedSeconds > 0)), sessions.Select(x => new SessionItem(x.s.SessionId, x.s.Title,
            x.s.Description, x.s.DurationSeconds, x.s.SortOrder,
            x.p?.CompletedAt != null ? "Completed" : x.p?.WatchedSeconds > 0 ? "InProgress" : "NotStarted",
            x.p?.WatchedSeconds ?? 0, x.p?.LastPositionSeconds ?? 0)).ToList(), assignmentId);
    }

    /// <summary>The most recently added recordings the caller can watch. Ids are assigned in the order added.</summary>
    [HttpGet("sessions/latest")]
    public async Task<IReadOnlyList<LatestSession>> LatestSessions(CancellationToken cancel)
    {
        await EnrolInPublishedCoursesAsync();
        var userId = User.UserId();
        var count = Math.Clamp(config.GetValue("Training:LatestSessionsCount", 4), 0, 24);
        return await (
            from s in db.Sessions
            join c in db.Courses on s.CourseId equals c.CourseId
            join e in db.Enrollments on c.CourseId equals e.CourseId
            where s.IsActive && c.Status == PublishStatus.Published && e.UserId == userId
            orderby s.SessionId descending
            select new LatestSession(s.SessionId, c.CourseId, s.Title, c.Title, s.DurationSeconds))
            .Take(count).ToListAsync(cancel);
    }

    [HttpPost("sessions/{id:int}/playback-token")]
    public async Task<PlaybackTokenResponse> PlaybackToken(int id)
    {
        var userId = User.UserId();
        await RequireSessionAsync(userId, id);
        var record = await db.SessionProgress.FindAsync(userId, id);
        if (record is null)
        {
            // The row's timestamp starts the clock used to validate reported viewing.
            db.SessionProgress.Add(record = new SessionProgress { UserId = userId, SessionId = id });
            await db.SaveChangesAsync();
        }
        var (token, expires) = playback.Create(userId, id);
        return new PlaybackTokenResponse($"/api/v1/sessions/{id}/stream?token={Uri.EscapeDataString(token)}", expires,
            record.LastPositionSeconds, JsonSerializer.Deserialize<int[][]>(record.WatchedRanges)!);
    }

    [HttpGet("sessions/{id:int}/stream"), AllowAnonymous]
    public async Task Stream(int id, [FromQuery] string token)
    {
        var userId = playback.ReadUserId(token, id) ?? throw new ApiException(401, "The playback link has expired.");
        if (!await db.Users.AnyAsync(u => u.UserId == userId && u.IsActive)) throw new ApiException(401, "Account is inactive.");
        var session = await RequireSessionAsync(userId, id);
        Response.Headers.CacheControl = "private, no-store";
        await video.StreamAsync(session.DriveFileId, HttpContext);
    }

    [HttpPut("sessions/{id:int}/progress")]
    public async Task<ProgressResponse> Progress(int id, ProgressRequest request)
    {
        var userId = User.UserId();
        var session = await RequireSessionAsync(userId, id);
        var threshold = await db.Courses.Where(c => c.CourseId == session.CourseId)
            .Select(c => c.CompletionThresholdPercent).SingleAsync();

        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead);
        var record = (await db.SessionProgress.FromSql(
                $"SELECT * FROM dbo.SessionProgress WITH (UPDLOCK) WHERE UserId = {userId} AND SessionId = {id}").ToListAsync())
            .FirstOrDefault() ?? throw new ApiException(409, "Start playback before reporting progress.");

        var now = DateTime.UtcNow;
        // At most 2x playback speed, counting no more than 60 seconds since the last accepted report.
        var budget = (int)(Math.Min((now - record.UpdatedAt).TotalSeconds, 60) * 2);
        var before = JsonSerializer.Deserialize<int[][]>(record.WatchedRanges)!;
        var ranges = WatchedRanges.Add(before, request.Ranges, session.DurationSeconds, budget);
        var watched = WatchedRanges.Total(ranges);

        if (watched > WatchedRanges.Total(before)) record.UpdatedAt = now;
        record.WatchedRanges = JsonSerializer.Serialize(ranges);
        record.WatchedSeconds = watched;
        record.LastPositionSeconds = Math.Min(request.LastPositionSeconds, session.DurationSeconds);
        if (record.CompletedAt is null && watched * 100L >= (long)session.DurationSeconds * threshold) record.CompletedAt = now;
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return new ProgressResponse(ranges, watched, record.LastPositionSeconds, record.CompletedAt != null);
    }

    /// <summary>In-house training: every signed-in staff member gets every published course.</summary>
    private async Task EnrolInPublishedCoursesAsync()
    {
        if (!config.GetValue("Training:OpenEnrollment", true)) return;
        var userId = User.UserId();
        await db.Database.ExecuteSqlAsync($"""
            INSERT dbo.Enrollments (UserId, CourseId)
            SELECT {userId}, c.CourseId FROM dbo.Courses c
            WHERE c.Status = 'Published'
              AND NOT EXISTS (SELECT 1 FROM dbo.Enrollments e WITH (UPDLOCK, HOLDLOCK)
                              WHERE e.UserId = {userId} AND e.CourseId = c.CourseId)
            """);
    }

    private async Task<Session> RequireSessionAsync(int userId, int sessionId) => await (
        from s in db.Sessions
        join c in db.Courses on s.CourseId equals c.CourseId
        join e in db.Enrollments on c.CourseId equals e.CourseId
        where s.SessionId == sessionId && s.IsActive && c.Status == PublishStatus.Published && e.UserId == userId
        select s).FirstOrDefaultAsync() ?? throw ApiException.NotFound("Session");

    private static CourseSummary Summary(ProgressReportRow r, Course c, bool watched) => new(c.CourseId, c.Title,
        c.Description, r.TotalSessions, r.CompletedSessions, c.MinSessionsRequired, r.AssignmentUnlocked,
        r.AssignmentStatus, watched || r.CompletedSessions > 0 || r.AssignmentStatus != "NotStarted");
}
