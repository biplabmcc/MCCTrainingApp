using MCCTraining.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace MCCTraining.Api.Controllers;

[ApiController, Route("api/v1")]
public class ContactController(AppDbContext db) : ControllerBase
{
    [HttpPost("contact"), AllowAnonymous, EnableRateLimiting("auth")]
    public async Task<IActionResult> Send(ContactRequest request)
    {
        db.ContactMessages.Add(new ContactMessage
        {
            FullName = request.FullName.Trim(), Email = request.Email.Trim(),
            Subject = request.Subject.Trim(), Message = request.Message.Trim()
        });
        await db.SaveChangesAsync();
        return Accepted();
    }

    [HttpGet("admin/messages"), Authorize(Roles = RoleNames.Admin)]
    public Task<List<ContactMessage>> List() =>
        db.ContactMessages.OrderByDescending(m => m.MessageId).Take(200).ToListAsync();
}
