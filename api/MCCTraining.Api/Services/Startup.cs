using MCCTraining.Api.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace MCCTraining.Api.Services;

public class DatabaseHealthCheck(AppDbContext db) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken ct = default) =>
        await db.Database.CanConnectAsync(ct) ? HealthCheckResult.Healthy() : HealthCheckResult.Unhealthy("Database unreachable.");
}

/// <summary>Creates the first administrator from Seed:AdminEmail and Seed:AdminPassword, only if none exists.</summary>
public static class AdminSeeder
{
    public static async Task RunAsync(WebApplication app)
    {
        var email = app.Configuration["Seed:AdminEmail"];
        var password = app.Configuration["Seed:AdminPassword"];
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password)) return;
        if (password.Length < 10) throw new InvalidOperationException("Seed:AdminPassword needs at least 10 characters.");

        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var adminRole = RoleNames.Ids[RoleNames.Admin];
        if (await db.UserRoles.AnyAsync(r => r.RoleId == adminRole)) return;
        if (await db.Users.AnyAsync(u => u.Email == email)) return;

        await using var tx = await db.Database.BeginTransactionAsync();
        var user = new User { FullName = "Administrator", Email = email };
        user.PasswordHash = scope.ServiceProvider.GetRequiredService<IPasswordHasher<User>>().HashPassword(user, password);
        db.Users.Add(user);
        await db.SaveChangesAsync();
        db.UserRoles.Add(new UserRole { UserId = user.UserId, RoleId = adminRole });
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        app.Logger.LogInformation("First administrator created.");
    }
}
