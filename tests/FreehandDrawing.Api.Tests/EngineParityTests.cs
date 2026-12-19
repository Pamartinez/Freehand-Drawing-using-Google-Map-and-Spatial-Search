using System.Text.Json;
using FreehandDrawing.Api.Models;
using FreehandDrawing.Api.Services;

namespace FreehandDrawing.Api.Tests;

public class EngineParityTests
{
    private static string PointsFile()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "site", "data", "points.json")))
            dir = dir.Parent;
        return Path.Combine(dir?.FullName ?? throw new FileNotFoundException("site/data/points.json"), "site", "data", "points.json");
    }

    public static IEnumerable<object[]> Shapes()
    {
        // A loop around Zilker/Barton Hills, a loop around downtown, and a thin diagonal strip.
        yield return [new[] { (30.280, -97.800), (30.285, -97.740), (30.250, -97.745), (30.245, -97.790) }];
        yield return [new[] { (30.285, -97.760), (30.285, -97.725), (30.255, -97.725), (30.255, -97.760) }];
        yield return [new[] { (30.31, -97.78), (30.32, -97.77), (30.25, -97.70), (30.24, -97.71) }];
    }

    [Theory, MemberData(nameof(Shapes))]
    public void Both_engines_find_the_same_listings(IEnumerable<(double Lat, double Lng)> shape)
    {
        if (!Engines.SqlAvailable) return;

        var store = LocationStore.Load(PointsFile());
        var info = new ApiGeographyInformation
        {
            Geographies = [.. shape.Select(s => new ApiGeography { Latitude = (decimal)s.Lat, Longitude = (decimal)s.Lng })]
        };

        var sql = new SearchService(Engines.Get("sql"), store).ApplyMapPolygon(info).Select(l => l.Id).Order().ToList();
        var nts = new SearchService(Engines.Get("nts"), store).ApplyMapPolygon(info).Select(l => l.Id).Order().ToList();

        Assert.NotEmpty(nts);
        Assert.Equal(sql, nts);
    }
}
