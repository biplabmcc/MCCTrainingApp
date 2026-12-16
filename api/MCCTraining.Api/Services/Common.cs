using System.Reflection;
using System.Security.Claims;
using System.Text;
using MCCTraining.Api.Data;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace MCCTraining.Api.Services;

public class ApiException(int status, string message) : Exception(message)
{
    public int Status { get; } = status;
    public static ApiException NotFound(string what = "Record") => new(404, $"{what} not found.");
}

public static class PrincipalExtensions
{
    public static int UserId(this ClaimsPrincipal user) => int.Parse(user.FindFirstValue("sub")!);
}

public class AuditService(AppDbContext db, IHttpContextAccessor http)
{
    /// <summary>Queues an audit row; it is written by the caller's next SaveChanges.</summary>
    public void Add(string action, string entity, object? id) => db.AuditLogs.Add(new AuditLog
    {
        UserId = http.HttpContext!.User.UserId(), Action = action, EntityName = entity, EntityId = id?.ToString()
    });
}

/// <summary>Turns application and database errors into ProblemDetails responses.</summary>
public class ErrorHandler(IProblemDetailsService problems, ILogger<ErrorHandler> log) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext ctx, Exception ex, CancellationToken ct)
    {
        var sql = ex as SqlException ?? ex.GetBaseException() as SqlException;
        var (status, message) = ex switch
        {
            ApiException a => (a.Status, a.Message),
            _ when sql is not null => sql.Number switch
            {
                // Error numbers raised by the procedures and triggers in the database script.
                51010 => (404, sql.Message),
                51011 or 51021 or 51024 => (403, sql.Message),
                51001 or 51002 or 51003 or 51012 or 51020 => (409, sql.Message),
                51022 or 51023 => (422, sql.Message),
                2601 or 2627 => (409, "A record with the same value already exists."),
                547 => (409, "The change conflicts with related data or a database rule."),
                _ => (500, "An unexpected error occurred.")
            },
            BadHttpRequestException b => (b.StatusCode, "Invalid request."),
            _ => (500, "An unexpected error occurred.")
        };
        if (status == 500) log.LogError(ex, "Unhandled error on {Method} {Path}", ctx.Request.Method, ctx.Request.Path);
        ctx.Response.StatusCode = status;
        return await problems.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = ctx, ProblemDetails = new ProblemDetails { Status = status, Title = message }
        });
    }
}

public static class Csv
{
    public static byte[] Write<T>(IEnumerable<T> rows)
    {
        var props = typeof(T).GetProperties(BindingFlags.Public | BindingFlags.Instance);
        var sb = new StringBuilder().AppendLine(string.Join(",", props.Select(p => p.Name)));
        foreach (var row in rows) sb.AppendLine(string.Join(",", props.Select(p => Cell(p.GetValue(row)))));
        return Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
    }

    private static string Cell(object? value)
    {
        var s = value is DateTime d
            ? d.ToString("yyyy-MM-dd HH:mm:ss")
            : Convert.ToString(value, System.Globalization.CultureInfo.InvariantCulture) ?? "";
        // Stop spreadsheet applications from running user text as a formula.
        if (value is string && s.Length > 0 && "=+-@\t\r".Contains(s[0])) s = "'" + s;
        return $"\"{s.Replace("\"", "\"\"")}\"";
    }

    /// <summary>Splits one CSV line, honouring double quotes.</summary>
    public static List<string> Split(string line)
    {
        var cells = new List<string>();
        var cell = new StringBuilder();
        var quoted = false;
        for (var i = 0; i < line.Length; i++)
        {
            var c = line[i];
            if (c == '"')
            {
                if (quoted && i + 1 < line.Length && line[i + 1] == '"') { cell.Append('"'); i++; }
                else quoted = !quoted;
            }
            else if (c == ',' && !quoted) { cells.Add(cell.ToString().Trim()); cell.Clear(); }
            else cell.Append(c);
        }
        cells.Add(cell.ToString().Trim());
        return cells;
    }
}
