using Microsoft.Extensions.FileProviders;
using FreehandDrawing.Api.Models;
using FreehandDrawing.Api.Services;
using FreehandDrawing.Api.Spatial;

var builder = WebApplication.CreateBuilder(args);

var siteRoot = Path.GetFullPath(builder.Configuration["SiteRoot"]
    ?? Path.Combine(builder.Environment.ContentRootPath, "..", "..", "site", "www"));

var dataPath = Path.GetFullPath(builder.Configuration["DataPath"]
    ?? Path.Combine(builder.Environment.ContentRootPath, "..", "..", "site", "data", "points.json"));

builder.Services.AddSingleton(LocationStore.Load(dataPath));
builder.Services.AddSingleton(SpatialEngines.Create(builder.Configuration["Spatial:Engine"]));
builder.Services.AddSingleton<SearchService>();

var app = builder.Build();

app.MapGet("/api/info", (SearchService search) => new { engine = search.EngineName });

app.MapPost("/api/search", (ApiGeographyInformation request, SearchService search) =>
{
    try
    {
        var matches = search.ApplyMapPolygon(request);
        return Results.Ok(new { engine = search.EngineName, count = matches.Count, matches });
    }
    catch (InvalidShapeException e)
    {
        return Results.BadRequest(new { error = e.Message });
    }
});

if (Directory.Exists(siteRoot))
{
    var files = new PhysicalFileProvider(siteRoot);
    app.UseDefaultFiles(new DefaultFilesOptions { FileProvider = files });
    app.UseStaticFiles(new StaticFileOptions { FileProvider = files });
}

app.Run();

public partial class Program;
