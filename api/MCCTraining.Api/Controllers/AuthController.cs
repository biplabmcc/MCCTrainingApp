using MCCTraining.Api.Data;
using MCCTraining.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace MCCTraining.Api.Controllers;

[ApiController, Route("api/v1/auth"), AllowAnonymous, EnableRateLimiting("auth")]
public class AuthController(AppDbContext db, TokenService tokens, IPasswordHasher<User> hasher, IEmailSender email,
    IOptions<JwtOptions> jwt, IConfiguration config) : ControllerBase
{
    private const string Cookie = "mcc_refresh";

    [HttpPost("login")]
    public async Task<AuthResponse> Login(LoginRequest request)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Email == request.Email);
        var invalid = new ApiException(401, "Invalid email or password.");
        if (user is null || !user.IsActive || user.PasswordHash is null || user.LockoutEndAt > DateTime.UtcNow) throw invalid;

        if (hasher.VerifyHashedPassword(user, user.PasswordHash, request.Password) == PasswordVerificationResult.Failed)
        {
            if (++user.AccessFailedCount >= 5)
            {
                user.LockoutEndAt = DateTime.UtcNow.AddMinutes(15);
                user.AccessFailedCount = 0;
            }
            await db.SaveChangesAsync();
            throw invalid;
        }
        user.AccessFailedCount = 0;
        user.LockoutEndAt = null;
        return await SignInAsync(user);
    }

    /// <summary>Self-registration. The account stays inactive until an administrator approves it.</summary>
    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterRequest request)
    {
        var address = request.Email.Trim();
        var domains = config.GetSection("Registration:AllowedDomains").Get<string[]>() ?? [];
        if (domains.Length > 0 && !domains.Contains(address.Split('@')[^1], StringComparer.OrdinalIgnoreCase))
            throw new ApiException(400, "Register with your company email address.");

        var user = new User { FullName = request.FullName.Trim(), Email = address, IsActive = false };
        user.PasswordHash = hasher.HashPassword(user, request.Password);
        if (!await db.Users.AnyAsync(u => u.Email == address))
        {
            await using var tx = await db.Database.BeginTransactionAsync();
            db.Users.Add(user);
            await db.SaveChangesAsync();
            db.UserRoles.Add(new UserRole { UserId = user.UserId, RoleId = RoleNames.Ids[RoleNames.Learner] });
            await db.SaveChangesAsync();
            await tx.CommitAsync();
        }
        return Accepted(); // same answer whether or not the email is already registered
    }

    [HttpPost("refresh")]
    public async Task<AuthResponse> Refresh()
    {
        var expired = new ApiException(401, "Please sign in again.");
        var token = await FindCookieTokenAsync() ?? throw expired;
        // Claim the token atomically so it can be exchanged only once.
        var claimed = await db.UserTokens.Where(t => t.TokenId == token.TokenId && t.UsedAt == null && t.ExpiresAt > DateTime.UtcNow)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.UsedAt, DateTime.UtcNow));
        if (claimed == 0)
        {
            await tokens.RevokeAllAsync(token.UserId, UserToken.Refresh); // possible token theft
            throw expired;
        }
        var user = await db.Users.FirstOrDefaultAsync(u => u.UserId == token.UserId && u.IsActive) ?? throw expired;
        return await SignInAsync(user);
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        if (await FindCookieTokenAsync() is { UsedAt: null } token)
        {
            token.UsedAt = DateTime.UtcNow;
            await db.SaveChangesAsync();
        }
        Response.Cookies.Delete(Cookie, CookieSettings(null));
        return NoContent();
    }

    [HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword(ForgotPasswordRequest request)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Email == request.Email && u.IsActive);
        if (user is not null)
        {
            await tokens.RevokeAllAsync(user.UserId, UserToken.PasswordReset);
            var raw = tokens.IssueToken(user.UserId, UserToken.PasswordReset, TimeSpan.FromHours(1));
            await db.SaveChangesAsync();
            await email.SendAsync(user.Email, "Reset your MCC Training password",
                $"Use this link within one hour:\n{config["App:ResetPasswordUrl"]}?token={raw}");
        }
        return Accepted(); // same answer whether or not the account exists
    }

    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword(ResetPasswordRequest request)
    {
        var hash = TokenService.Hash(request.Token);
        var token = await db.UserTokens.FirstOrDefaultAsync(t => t.TokenHash == hash && t.TokenType == UserToken.PasswordReset
                        && t.UsedAt == null && t.ExpiresAt > DateTime.UtcNow)
                    ?? throw new ApiException(400, "The reset link is invalid or has expired.");
        var user = await db.Users.SingleAsync(u => u.UserId == token.UserId);
        user.PasswordHash = hasher.HashPassword(user, request.NewPassword);
        user.AccessFailedCount = 0;
        user.LockoutEndAt = null;
        token.UsedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        await tokens.RevokeAllAsync(user.UserId, UserToken.Refresh);
        return NoContent();
    }

    private async Task<AuthResponse> SignInAsync(User user)
    {
        var roles = await (from ur in db.UserRoles
                           join r in db.Roles on ur.RoleId equals r.RoleId
                           where ur.UserId == user.UserId
                           select r.Name).ToListAsync();
        var life = TimeSpan.FromDays(jwt.Value.RefreshDays);
        var refresh = tokens.IssueToken(user.UserId, UserToken.Refresh, life);
        await db.SaveChangesAsync();
        Response.Cookies.Append(Cookie, refresh, CookieSettings(life));
        var (access, expires) = tokens.CreateAccessToken(user, roles);
        return new AuthResponse(access, expires, new UserInfo(user.UserId, user.FullName, user.Email, roles));
    }

    private async Task<UserToken?> FindCookieTokenAsync()
    {
        if (!Request.Cookies.TryGetValue(Cookie, out var raw)) return null;
        var hash = TokenService.Hash(raw);
        return await db.UserTokens.FirstOrDefaultAsync(t => t.TokenHash == hash && t.TokenType == UserToken.Refresh);
    }

    private static CookieOptions CookieSettings(TimeSpan? maxAge) => new()
    {
        HttpOnly = true, Secure = true, SameSite = SameSiteMode.Strict, Path = "/api/v1/auth", MaxAge = maxAge
    };
}
