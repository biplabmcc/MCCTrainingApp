using MCCTraining.Api.Data;
using MCCTraining.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace MCCTraining.Api.Controllers;

/// <summary>Home page noticeboard. Reading is public; only administrators change notices.</summary>
[ApiController, Route("api/v1")]
public class NoticesController(AppDbContext db, AuditService audit, IConfiguration config) : ControllerBase
{
    [HttpGet("notices"), AllowAnonymous]
    public Task<List<NoticeItem>> Current()
    {
        var count = Math.Clamp(config.GetValue("Noticeboard:MaxItems", 10), 0, 50);
        return db.Notices.Where(n => n.IsActive).OrderByDescending(n => n.NoticeId).Take(count)
            .Select(n => new NoticeItem(n.NoticeId, n.Title, n.Message, n.CreatedAt)).ToListAsync();
    }

    [HttpGet("admin/notices"), Authorize(Roles = RoleNames.Admin)]
    public Task<List<Notice>> All() => db.Notices.OrderByDescending(n => n.NoticeId).Take(200).ToListAsync();

    [HttpPost("admin/notices"), Authorize(Roles = RoleNames.Admin)]
    public async Task<IActionResult> Create(NoticeInput input)
    {
        var notice = new Notice();
        Apply(notice, input);
        await using var tx = await db.Database.BeginTransactionAsync();
        db.Notices.Add(notice);
        await db.SaveChangesAsync();
        audit.Add("Create", "Notice", notice.NoticeId);
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return StatusCode(201, new { id = notice.NoticeId });
    }

    [HttpPut("admin/notices/{id:int}"), Authorize(Roles = RoleNames.Admin)]
    public async Task<IActionResult> Update(int id, NoticeInput input)
    {
        var notice = await db.Notices.FindAsync(id) ?? throw ApiException.NotFound("Notice");
        Apply(notice, input);
        audit.Add("Update", "Notice", id);
        await db.SaveChangesAsync();
        return NoContent();
    }

    private static void Apply(Notice n, NoticeInput i)
    {
        n.Title = i.Title.Trim(); n.Message = i.Message.Trim(); n.IsActive = i.IsActive;
    }
}
