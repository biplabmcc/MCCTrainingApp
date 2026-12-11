using MCCTraining.Api.Data;
using MCCTraining.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace MCCTraining.Api.Controllers;

/// <summary>Training events on the home page calendar. Reading is public; only administrators change events.</summary>
[ApiController, Route("api/v1")]
public class EventsController(AppDbContext db, AuditService audit, IConfiguration config) : ControllerBase
{
    [HttpGet("events"), AllowAnonymous]
    public Task<List<EventItem>> Upcoming()
    {
        var count = Math.Clamp(config.GetValue("Calendar:MaxEvents", 100), 0, 500);
        var today = Today();
        return db.TrainingEvents.Where(e => e.IsActive && e.EventDate >= today)
            .OrderBy(e => e.EventDate).ThenBy(e => e.StartTime).ThenBy(e => e.EventId).Take(count)
            .Select(e => new EventItem(e.EventId, e.Title, e.EventDate, e.StartTime, e.Details)).ToListAsync();
    }

    /// <summary>The date in Calendar:TimeZone, or on the server clock when that is empty or not recognised.</summary>
    private DateOnly Today()
    {
        var zone = TimeZoneInfo.TryFindSystemTimeZoneById(config["Calendar:TimeZone"] ?? "", out var found) ? found : TimeZoneInfo.Local;
        return DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, zone));
    }

    [HttpGet("admin/events"), Authorize(Roles = RoleNames.Admin)]
    public Task<List<TrainingEvent>> All() =>
        db.TrainingEvents.OrderByDescending(e => e.EventDate).ThenByDescending(e => e.EventId).Take(200).ToListAsync();

    [HttpPost("admin/events"), Authorize(Roles = RoleNames.Admin)]
    public async Task<IActionResult> Create(EventInput input)
    {
        var item = new TrainingEvent();
        Apply(item, input);
        await using var tx = await db.Database.BeginTransactionAsync();
        db.TrainingEvents.Add(item);
        await db.SaveChangesAsync();
        audit.Add("Create", "TrainingEvent", item.EventId);
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return StatusCode(201, new { id = item.EventId });
    }

    [HttpPut("admin/events/{id:int}")]
    [Authorize(Roles = RoleNames.Admin)]
    public async Task<IActionResult> Update(int id, EventInput input)
    {
        var item = await db.TrainingEvents.FindAsync(id) ?? throw ApiException.NotFound("Event");
        Apply(item, input);
        audit.Add("Update", "TrainingEvent", id);
        await db.SaveChangesAsync();
        return NoContent();
    }

    private static void Apply(TrainingEvent e, EventInput i)
    {
        e.Title = i.Title.Trim(); e.EventDate = i.EventDate!.Value; e.StartTime = i.StartTime;
        e.Details = string.IsNullOrWhiteSpace(i.Details) ? null : i.Details.Trim(); e.IsActive = i.IsActive;
    }
}
