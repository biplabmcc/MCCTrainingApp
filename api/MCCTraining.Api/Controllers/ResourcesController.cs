using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MCCTraining.Api.Services;

namespace MCCTraining.Api.Controllers;

/// <summary>
/// PDF handouts. A topic reads from its own Drive folder (Resources:DriveFolders:{topic}), else from its subfolder
/// of Resources:DriveFolderId, else from {Resources:Folder} on the server.
/// </summary>
[ApiController, Route("api/v1/resources"), Authorize]
public class ResourcesController(IConfiguration config, DriveDocuments drive) : ControllerBase
{
    // Only these folders can be read. The keys match web/src/lib/topics.ts.
    private static readonly Dictionary<string, string[]> Topics = new()
    {
        ["dotnet"] = [".Net"], ["oracle"] = ["Oracle"], ["frontend"] = ["FrontEnd"], ["backend"] = ["Backend"],
        ["salesforce"] = ["SalesForce"], ["vibecoding"] = ["VibeCoding"], ["agenticai"] = ["AgenticAI"], ["softskills"] = ["SoftSkills"]
    };

    [HttpGet("{topic}/pdf")]
    public async Task<IEnumerable<string>> List(string topic, CancellationToken ct)
    {
        var folders = Folders(topic);
        return await DriveFiles(topic, folders, ct) is { } documents
            ? documents.Select(d => d.Name)
            : LocalFiles(folders).Select(f => f.Name).Order();
    }

    [HttpGet("{topic}/pdf/{name}")]
    public async Task<IActionResult> Download(string topic, string name, CancellationToken ct)
    {
        var folders = Folders(topic);
        // The name is only compared with the folder listing, never joined into a path or a Drive query.
        if (await DriveFiles(topic, folders, ct) is { } documents)
        {
            var document = documents.FirstOrDefault(d => d.Name == name) ?? throw ApiException.NotFound("Document");
            return File(await drive.OpenAsync(document.Id, ct), "application/pdf", document.Name);
        }
        var file = LocalFiles(folders).FirstOrDefault(f => f.Name == name) ?? throw ApiException.NotFound("Document");
        return PhysicalFile(file.FullName, "application/pdf", file.Name);
    }

    /// <summary>Null when the topic is not set up to read from Drive.</summary>
    private async Task<IReadOnlyList<DriveDocument>?> DriveFiles(string topic, string[] folders, CancellationToken ct)
    {
        if (FolderId($"Resources:DriveFolders:{topic}") is { } own) return await drive.ListFolderAsync(own, ct);
        if (FolderId("Resources:DriveFolderId") is { } root) return await drive.ListTopicAsync(root, folders, ct);
        return null;
    }

    private string? FolderId(string setting) =>
        config[setting] is { } value && !string.IsNullOrWhiteSpace(value) ? DriveFileIds.Parse(value) : null;

    private static string[] Folders(string topic) =>
        Topics.TryGetValue(topic, out var folders) ? folders : throw ApiException.NotFound("Topic");

    private IEnumerable<FileInfo> LocalFiles(string[] folders)
    {
        var root = config["Resources:Folder"];
        if (string.IsNullOrWhiteSpace(root)) return [];
        return folders.Select(f => new DirectoryInfo(Path.GetFullPath(Path.Combine(root, f, "PDF"))))
            .Where(d => d.Exists).SelectMany(d => d.GetFiles("*.pdf"));
    }
}
