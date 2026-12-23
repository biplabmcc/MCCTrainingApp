using System.ComponentModel.DataAnnotations;
using MCCTraining.Api.Data;
using MCCTraining.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace MCCTraining.Api.Controllers;

[ApiController, Route("api/v1/admin/users"), Authorize(Roles = RoleNames.Admin)]
public class AdminUsersController(AppDbContext db, IPasswordHasher<User> hasher, TokenService tokens, AuditService audit)
    : ControllerBase
{
    [HttpGet]
    public async Task<IEnumerable<UserRow>> List([FromQuery] string? search)
    {
        var users = await db.Users.Where(u => search == null || u.FullName.Contains(search) || u.Email.Contains(search))
            .OrderBy(u => u.FullName).ToListAsync();
        var roles = (await (from ur in db.UserRoles
                            join r in db.Roles on ur.RoleId equals r.RoleId
                            select new { ur.UserId, r.Name }).ToListAsync()).ToLookup(x => x.UserId, x => x.Name);
        return users.Select(u => new UserRow(u.UserId, u.FullName, u.Email, u.IsActive, roles[u.UserId].ToList()));
    }

    /// <summary>Without a password the user sets one through "forgot password".</summary>
    [HttpPost]
    public async Task<IActionResult> Create(UserCreate input)
    {
        var user = await AddUserAsync(input.FullName, input.Email, input.Password, RoleIds(input.Roles));
        audit.Add("Create", "User", user.UserId);
        await db.SaveChangesAsync();
        return Created($"/api/v1/admin/users/{user.UserId}", new { user.UserId });
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, UserUpdate input)
    {
        var roleIds = RoleIds(input.Roles);
        var user = await db.Users.FindAsync(id) ?? throw ApiException.NotFound("User");
        if (id == User.UserId() && (!input.IsActive || !roleIds.Contains(RoleNames.Ids[RoleNames.Admin])))
            throw new ApiException(409, "You cannot deactivate yourself or remove your own administrator role.");

        user.FullName = input.FullName.Trim();
        user.IsActive = input.IsActive;
        var current = await db.UserRoles.Where(r => r.UserId == id).ToListAsync();
        db.UserRoles.RemoveRange(current.Where(r => !roleIds.Contains(r.RoleId)));
        db.UserRoles.AddRange(roleIds.Where(r => current.All(c => c.RoleId != r))
            .Select(r => new UserRole { UserId = id, RoleId = r }));
        audit.Add("Update", "User", id);
        await db.SaveChangesAsync();
        // The user must sign in again, which issues a token with the new roles.
        await tokens.RevokeAllAsync(id, UserToken.Refresh);
        return NoContent();
    }

    /// <summary>Users are deactivated, never deleted, so that history is kept.</summary>
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Deactivate(int id)
    {
        if (id == User.UserId()) throw new ApiException(409, "You cannot deactivate yourself.");
        var user = await db.Users.FindAsync(id) ?? throw ApiException.NotFound("User");
        user.IsActive = false;
        audit.Add("Deactivate", "User", id);
        await db.SaveChangesAsync();
        await tokens.RevokeAllAsync(id, UserToken.Refresh);
        return NoContent();
    }

    /// <summary>CSV with the header FullName,Email. Imported users are learners.</summary>
    [HttpPost("import"), RequestSizeLimit(1_000_000)]
    public async Task<ImportResult> Import(IFormFile file)
    {
        using var reader = new StreamReader(file.OpenReadStream());
        var header = await reader.ReadLineAsync() ?? "";
        if (!Csv.Split(header).SequenceEqual(["FullName", "Email"], StringComparer.OrdinalIgnoreCase))
            throw new ApiException(400, "The first line must be: FullName,Email");

        var errors = new List<string>();
        var created = 0;
        for (var line = 2; await reader.ReadLineAsync() is { } text; line++)
        {
            if (string.IsNullOrWhiteSpace(text)) continue;
            var cells = Csv.Split(text);
            if (cells.Count != 2 || cells[0].Length is 0 or > 150 || cells[1].Length > 256
                || !new EmailAddressAttribute().IsValid(cells[1]))
                errors.Add($"Line {line}: invalid name or email.");
            else if (await db.Users.AnyAsync(u => u.Email == cells[1]))
                errors.Add($"Line {line}: {cells[1]} already exists.");
            else
            {
                await AddUserAsync(cells[0], cells[1], null, [RoleNames.Ids[RoleNames.Learner]]);
                created++;
            }
        }
        audit.Add("Import", "User", created);
        await db.SaveChangesAsync();
        return new ImportResult(created, errors);
    }

    private async Task<User> AddUserAsync(string name, string email, string? password, IReadOnlyCollection<int> roleIds)
    {
        await using var tx = await db.Database.BeginTransactionAsync();
        var user = new User { FullName = name.Trim(), Email = email.Trim() };
        if (password != null) user.PasswordHash = hasher.HashPassword(user, password);
        db.Users.Add(user);
        await db.SaveChangesAsync();
        db.UserRoles.AddRange(roleIds.Select(r => new UserRole { UserId = user.UserId, RoleId = r }));
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return user;
    }

    private static List<int> RoleIds(string[] roles)
    {
        var ids = roles.Select(r => RoleNames.Ids.TryGetValue(r, out var id)
            ? id
            : throw new ApiException(400, $"Unknown role '{r}'.")).Distinct().ToList();
        if (ids.Count > 1 && ids.Contains(RoleNames.Ids[RoleNames.Admin]))
            throw new ApiException(400, "An administrator can only have the Administrator role. Untick the other roles.");
        return ids;
    }
}
