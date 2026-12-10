using System.Net;
using System.Net.Mail;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using MCCTraining.Api.Data;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace MCCTraining.Api.Services;

public class JwtOptions
{
    public string Issuer { get; set; } = "mcc-training";
    public string Audience { get; set; } = "mcc-training-spa";
    public string Key { get; set; } = "";
    public int AccessMinutes { get; set; } = 15;
    public int RefreshDays { get; set; } = 7;
    public SymmetricSecurityKey SigningKey => new(Encoding.UTF8.GetBytes(Key));
}

public class TokenService(AppDbContext db, IOptions<JwtOptions> options)
{
    private readonly JwtOptions _jwt = options.Value;

    public (string Token, DateTime ExpiresAt) CreateAccessToken(User user, IEnumerable<string> roles)
    {
        var expires = DateTime.UtcNow.AddMinutes(_jwt.AccessMinutes);
        var claims = new List<Claim> { new("sub", user.UserId.ToString()), new("name", user.FullName) };
        claims.AddRange(roles.Select(r => new Claim("role", r)));
        var token = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = _jwt.Issuer, Audience = _jwt.Audience, Expires = expires,
            Subject = new ClaimsIdentity(claims),
            SigningCredentials = new SigningCredentials(_jwt.SigningKey, SecurityAlgorithms.HmacSha256)
        });
        return (token, expires);
    }

    /// <summary>Creates a random token and stores only its hash. The caller saves changes.</summary>
    public string IssueToken(int userId, string type, TimeSpan lifetime)
    {
        var raw = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        db.UserTokens.Add(new UserToken
        {
            UserId = userId, TokenType = type, TokenHash = Hash(raw), ExpiresAt = DateTime.UtcNow.Add(lifetime)
        });
        return raw;
    }

    public static byte[] Hash(string raw) => SHA256.HashData(Encoding.UTF8.GetBytes(raw));

    public Task RevokeAllAsync(int userId, string type) => db.UserTokens
        .Where(t => t.UserId == userId && t.TokenType == type && t.UsedAt == null)
        .ExecuteUpdateAsync(s => s.SetProperty(t => t.UsedAt, DateTime.UtcNow));
}

/// <summary>Short-lived, user- and session-bound token for the video URL (a video element cannot send headers).</summary>
public class PlaybackTokens(IDataProtectionProvider provider, IConfiguration config)
{
    private readonly ITimeLimitedDataProtector _protector = provider.CreateProtector("playback").ToTimeLimitedDataProtector();

    public (string Token, DateTime ExpiresAt) Create(int userId, int sessionId)
    {
        var life = TimeSpan.FromMinutes(config.GetValue("Video:PlaybackTokenMinutes", 120));
        return (_protector.Protect($"{userId}:{sessionId}", life), DateTime.UtcNow.Add(life));
    }

    public int? ReadUserId(string token, int sessionId)
    {
        try
        {
            var parts = _protector.Unprotect(token).Split(':');
            return int.Parse(parts[1]) == sessionId ? int.Parse(parts[0]) : null;
        }
        catch (CryptographicException) { return null; }
    }
}

public interface IEmailSender { Task SendAsync(string to, string subject, string body); }

public class EmailSender(IConfiguration config, IHostEnvironment env, ILogger<EmailSender> log) : IEmailSender
{
    public async Task SendAsync(string to, string subject, string body)
    {
        var smtp = config.GetSection("Smtp");
        if (string.IsNullOrWhiteSpace(smtp["Host"]))
        {
            // Without SMTP the message is shown only on a developer machine; it contains a reset link.
            if (env.IsDevelopment()) log.LogWarning("Email to {To}: {Subject}\n{Body}", to, subject, body);
            else log.LogError("SMTP is not configured; email '{Subject}' was not sent.", subject);
            return;
        }
        using var client = new SmtpClient(smtp["Host"], smtp.GetValue("Port", 587))
        {
            EnableSsl = true, Credentials = new NetworkCredential(smtp["User"], smtp["Password"])
        };
        using var message = new MailMessage(smtp["From"]!, to, subject, body);
        await client.SendMailAsync(message);
    }
}
