using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MCCTraining.Api.Services;

namespace MCCTraining.Api.Controllers;

/// <summary>PDF handouts, read from {Resources:Folder}\{topic folder}\PDF.</summary>
[ApiController, Route("api/v1/resources"), Authorize]
public class ResourcesController(IConfiguration config) : ControllerBase
{
    // Only these folders can be read. The keys match web/src/lib/topics.ts.
    private static readonly Dictionary<string, string[]> Topics = new()
    {
        ["dotnet"] = [".Net"], ["oracle"] = ["Oracle"], ["frontend"] = ["FrontEnd"], ["backend"] = ["Backend"],
        ["salesforce"] = ["SalesForce"], ["vibecoding"] = ["VibeCoding"], ["agenticai"] = ["AgenticAI"], ["softskills"] = ["SoftSkills"]
    };

    [HttpGet("{topic}/pdf")]
    public IEnumerable<string> List(string topic) => Files(topic).Select(f => f.Name).Order();

    [HttpGet("{topic}/pdf/{name}")]
    public IActionResult Download(string topic, string name)
    {
        // The name is only compared with the folder listing, never joined into a path.
        var file = Files(topic).FirstOrDefault(f => f.Name == name) ?? throw ApiException.NotFound("Document");
        return PhysicalFile(file.FullName, "application/pdf", file.Name);
    }

    private IEnumerable<FileInfo> Files(string topic)
    {
        if (!Topics.TryGetValue(topic, out var folders)) throw ApiException.NotFound("Topic");
        var root = config["Resources:Folder"];
        if (string.IsNullOrWhiteSpace(root)) return [];
        return folders.Select(f => new DirectoryInfo(Path.GetFullPath(Path.Combine(root, f, "PDF"))))
            .Where(d => d.Exists).SelectMany(d => d.GetFiles("*.pdf"));
    }
}
