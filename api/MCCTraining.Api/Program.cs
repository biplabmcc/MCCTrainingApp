using System.Threading.RateLimiting;
using MCCTraining.Api.Data;
using MCCTraining.Api.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;
var services = builder.Services;

var jwt = config.GetSection("Jwt").Get<JwtOptions>() ?? new JwtOptions();
if (jwt.Key.Length < 32)
    throw new InvalidOperationException("Set Jwt:Key (at least 32 characters) with user secrets or the Jwt__Key environment variable.");
services.Configure<JwtOptions>(config.GetSection("Jwt"));

services.AddDbContext<AppDbContext>(o => o.UseSqlServer(config.GetConnectionString("Default")));
services.AddControllers();
services.AddOpenApi();
services.AddProblemDetails();
services.AddExceptionHandler<ErrorHandler>();
services.AddHttpContextAccessor();
services.AddDataProtection();
services.AddHealthChecks().AddCheck<DatabaseHealthCheck>("database");

services.AddSingleton<IPasswordHasher<User>, PasswordHasher<User>>();
services.AddSingleton<PlaybackTokens>();
services.AddSingleton<IEmailSender, EmailSender>();
services.AddScoped<TokenService>();
services.AddScoped<AuditService>();
services.AddScoped<SubmissionService>();
services.AddScoped<CourseProgressService>();

services.AddSingleton<DriveClient>();
services.AddSingleton<DriveDocuments>();

var localVideos = config["Video:LocalFolder"];
if (builder.Environment.IsDevelopment() && !string.IsNullOrWhiteSpace(localVideos))
    services.AddSingleton<IVideoSource>(new LocalVideoSource(localVideos));
else
    services.AddSingleton<IVideoSource, DriveVideoSource>();

services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
{
    o.MapInboundClaims = false;
    o.TokenValidationParameters = new()
    {
        ValidIssuer = jwt.Issuer, ValidAudience = jwt.Audience, IssuerSigningKey = jwt.SigningKey,
        NameClaimType = "name", RoleClaimType = "role", ClockSkew = TimeSpan.FromSeconds(30)
    };
    o.Events = new JwtBearerEvents
    {
        // Deactivated users lose access at once, not when the token expires.
        OnTokenValidated = async ctx =>
        {
            var db = ctx.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
            var id = ctx.Principal!.UserId();
            if (!await db.Users.AnyAsync(u => u.UserId == id && u.IsActive)) ctx.Fail("Account is inactive.");
        }
    };
});
services.AddAuthorization();

services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins(config.GetSection("Cors:Origins").Get<string[]>() ?? [])
    .AllowAnyHeader().AllowAnyMethod().AllowCredentials()
    .WithExposedHeaders("Content-Disposition")));

services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("auth", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions
        {
            Window = TimeSpan.FromMinutes(1), PermitLimit = config.GetValue("RateLimit:AuthPerMinute", 20)
        }));
});

var app = builder.Build();

app.UseExceptionHandler();
app.UseStatusCodePages();
if (app.Environment.IsDevelopment()) app.MapOpenApi();
else
{
    app.UseHsts();
    app.UseHttpsRedirection();
}
// The built React app is served from wwwroot, so the site and API share one origin.
app.UseDefaultFiles();
app.UseStaticFiles();
app.UseRouting();
app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.MapHealthChecks("/health");
app.MapFallback("/api/{**path}", () => Results.NotFound());
app.MapFallbackToFile("index.html");

await AdminSeeder.RunAsync(app);
app.Run();
