using System.Net;
using Google.Apis.Auth.OAuth2;
using Google.Apis.Drive.v3;
using Google.Apis.Services;

namespace MCCTraining.Api.Services;

/// <summary>Read-only Google Drive access through the service account, shared by recordings and documents.</summary>
public sealed class DriveClient(IConfiguration config)
{
    private readonly Lazy<DriveService> _service = new(() =>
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

    public DriveService Service => _service.Value;
}

public record DriveDocument(string Id, string Name);

/// <summary>
/// PDF handouts in Drive. A topic has either its own folder, or a subfolder of one documents folder.
/// The PDFs sit in the topic's folder, or in a subfolder of it named PDF.
/// </summary>
public sealed class DriveDocuments(DriveClient drive, ILogger<DriveDocuments> log)
{
    private const string FolderType = "application/vnd.google-apps.folder";
    private const string Unreadable = "The documents could not be read from Google Drive. Please try again later or tell your administrator.";

    /// <summary>PDFs of a topic that has its own folder.</summary>
    public Task<IReadOnlyList<DriveDocument>> ListFolderAsync(string folderId, CancellationToken ct) =>
        ListAsync(folderId, () => PdfsAsync(folderId, ct), ct);

    /// <summary>PDFs of a topic found by folder name under the documents folder.</summary>
    public Task<IReadOnlyList<DriveDocument>> ListTopicAsync(string rootId, string[] topicFolders, CancellationToken ct) =>
        ListAsync(rootId, async () =>
        {
            var documents = new List<DriveDocument>();
            foreach (var topic in (await ChildrenAsync(rootId, FolderType, ct))
                         .Where(f => topicFolders.Contains(f.Name, StringComparer.OrdinalIgnoreCase)))
                documents.AddRange(await PdfsAsync(topic.Id, ct));
            return documents;
        }, ct);

    private async Task<IReadOnlyList<DriveDocument>> ListAsync(
        string folderId, Func<Task<List<DriveDocument>>> read, CancellationToken ct)
    {
        try
        {
            // Listing a folder that is not shared returns nothing, so check it first to report the real problem.
            var folder = drive.Service.Files.Get(folderId);
            folder.SupportsAllDrives = true;
            await folder.ExecuteAsync(ct);

            return (await read())
                .Select(d => d.Name.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase) ? d : d with { Name = d.Name + ".pdf" })
                .DistinctBy(d => d.Name).OrderBy(d => d.Name).ToList();
        }
        catch (Exception e) when (e is Google.GoogleApiException or HttpRequestException)
        {
            log.LogError(e, "Could not list documents. Check that the Drive folder is shared with the service account.");
            throw new ApiException(502, Unreadable);
        }
    }

    private async Task<List<DriveDocument>> PdfsAsync(string folderId, CancellationToken ct)
    {
        var pdfFolder = (await ChildrenAsync(folderId, FolderType, ct))
            .FirstOrDefault(f => f.Name.Equals("PDF", StringComparison.OrdinalIgnoreCase));
        return await ChildrenAsync(pdfFolder?.Id ?? folderId, "application/pdf", ct);
    }

    public async Task<Stream> OpenAsync(string fileId, CancellationToken ct)
    {
        var response = await drive.Service.HttpClient.GetAsync(
            $"https://www.googleapis.com/drive/v3/files/{fileId}?alt=media&supportsAllDrives=true",
            HttpCompletionOption.ResponseHeadersRead, ct);
        if (response.StatusCode == HttpStatusCode.OK) return await response.Content.ReadAsStreamAsync(ct);

        log.LogError("Drive returned {Status} for a document.", response.StatusCode);
        response.Dispose();
        throw new ApiException(502, Unreadable);
    }

    private async Task<List<DriveDocument>> ChildrenAsync(string parentId, string mimeType, CancellationToken ct)
    {
        var found = new List<DriveDocument>();
        var request = drive.Service.Files.List();
        request.Q = $"'{parentId}' in parents and mimeType = '{mimeType}' and trashed = false";
        request.Fields = "nextPageToken, files(id, name)";
        request.PageSize = 1000;
        request.SupportsAllDrives = true;
        request.IncludeItemsFromAllDrives = true;
        do
        {
            var page = await request.ExecuteAsync(ct);
            found.AddRange(page.Files.Select(f => new DriveDocument(f.Id, f.Name)));
            request.PageToken = page.NextPageToken;
        }
        while (request.PageToken != null);
        return found;
    }
}
