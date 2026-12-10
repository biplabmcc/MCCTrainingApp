using System.Net;
using System.Net.Http.Headers;
using System.Text.RegularExpressions;
using Google.Apis.Auth.OAuth2;
using Google.Apis.Drive.v3;
using Google.Apis.Services;

namespace MCCTraining.Api.Services;

/// <summary>Where recordings come from. Swap the implementation to move away from Drive.</summary>
public interface IVideoSource
{
    /// <summary>Returns null when the file is a readable video, otherwise the reason it is not.</summary>
    Task<string?> ValidateAsync(string fileId, CancellationToken ct);
    Task StreamAsync(string fileId, HttpContext context);
}

public static partial class DriveFileIds
{
    [GeneratedRegex(@"^[A-Za-z0-9_-]{1,128}$")] private static partial Regex Valid();
    [GeneratedRegex(@"(?:/d/|[?&]id=)([A-Za-z0-9_-]+)")] private static partial Regex InLink();

    /// <summary>Accepts a bare file ID or a Drive share link.</summary>
    public static string Parse(string value)
    {
        var match = InLink().Match(value);
        var id = match.Success ? match.Groups[1].Value : value.Trim();
        return Valid().IsMatch(id) ? id : throw new ApiException(400, "Enter a valid Google Drive file ID or link.");
    }
}

public sealed class DriveVideoSource(IConfiguration config) : IVideoSource
{
    private readonly Lazy<DriveService> _drive = new(() =>
    {
        var path = config["Video:ServiceAccountKeyFile"];
        if (string.IsNullOrWhiteSpace(path) || !File.Exists(path))
            throw new ApiException(503, "Google Drive access is not configured.");
        var credential = CredentialFactory.FromFile<ServiceAccountCredential>(path).ToGoogleCredential()
            .CreateScoped(DriveService.Scope.DriveReadonly);
        return new DriveService(new BaseClientService.Initializer
        {
            HttpClientInitializer = credential, ApplicationName = "MCC Training"
        });
    });

    public async Task<string?> ValidateAsync(string fileId, CancellationToken ct)
    {
        try
        {
            var request = _drive.Value.Files.Get(fileId);
            request.Fields = "id,mimeType,trashed";
            request.SupportsAllDrives = true;
            var file = await request.ExecuteAsync(ct);
            if (file.Trashed == true) return "The Drive file is in the bin.";
            return file.MimeType.StartsWith("video/") ? null : "The Drive file is not a video.";
        }
        catch (Google.GoogleApiException e) when (e.HttpStatusCode is HttpStatusCode.NotFound or HttpStatusCode.Forbidden)
        {
            return "The Drive file was not found or is not shared with the service account.";
        }
    }

    public async Task StreamAsync(string fileId, HttpContext context)
    {
        var ct = context.RequestAborted;
        using var request = new HttpRequestMessage(HttpMethod.Get,
            $"https://www.googleapis.com/drive/v3/files/{fileId}?alt=media&supportsAllDrives=true");
        if (RangeHeaderValue.TryParse(context.Request.Headers.Range.ToString(), out var range)) request.Headers.Range = range;

        using var upstream = await _drive.Value.HttpClient.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, ct);
        if (upstream.StatusCode is not (HttpStatusCode.OK or HttpStatusCode.PartialContent or HttpStatusCode.RequestedRangeNotSatisfiable))
            throw new ApiException(502, "The recording could not be read from Google Drive.");

        var response = context.Response;
        response.StatusCode = (int)upstream.StatusCode;
        response.ContentType = upstream.Content.Headers.ContentType?.ToString() ?? "video/mp4";
        response.ContentLength = upstream.Content.Headers.ContentLength;
        response.Headers.AcceptRanges = "bytes";
        if (upstream.Content.Headers.ContentRange is { } contentRange) response.Headers.ContentRange = contentRange.ToString();
        try { await upstream.Content.CopyToAsync(response.Body, ct); }
        catch (OperationCanceledException) { /* the viewer seeked or closed the page */ }
    }
}

/// <summary>Development only: serves {folder}/{fileId}.mp4 so the app can run without Google credentials.</summary>
public sealed class LocalVideoSource(string folder) : IVideoSource
{
    private string PathFor(string fileId) => Path.GetFullPath(Path.Combine(folder, DriveFileIds.Parse(fileId) + ".mp4"));

    public Task<string?> ValidateAsync(string fileId, CancellationToken ct) =>
        Task.FromResult(File.Exists(PathFor(fileId)) ? null : "No matching file in the local video folder.");

    public Task StreamAsync(string fileId, HttpContext context)
    {
        var path = PathFor(fileId);
        if (!File.Exists(path)) throw ApiException.NotFound("Recording");
        return Results.File(path, "video/mp4", enableRangeProcessing: true).ExecuteAsync(context);
    }
}
