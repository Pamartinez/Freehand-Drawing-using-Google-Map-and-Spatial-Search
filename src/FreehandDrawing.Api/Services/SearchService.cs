using System.Globalization;
using FreehandDrawing.Api.Models;
using FreehandDrawing.Api.Spatial;

namespace FreehandDrawing.Api.Services;

public sealed class SearchService(ISpatialEngine engine, LocationStore store)
{
    public string EngineName => engine.Name;

    public IReadOnlyList<Location> ApplyMapPolygon(ApiGeographyInformation @params)
    {
        var area = ValidatePolygonIntersects(@params);
        var polygon = engine.BuildMatcher(area);

        var (minLat, minLng, maxLat, maxLng) = BoundsOf(@params);

        return store.All
            .Where(c => c.Latitude >= minLat && c.Latitude <= maxLat &&
                        c.Longitude >= minLng && c.Longitude <= maxLng)
            .Where(c => polygon.Intersects((double)c.Latitude, (double)c.Longitude))
            .ToList();
    }

    // Closes the ring if needed, checks it is a real shape, and hands back a valid WKT polygon.
    public string ValidatePolygonIntersects(ApiGeographyInformation searchParams)
    {
        var ring = new List<ApiGeography>();
        foreach (var g in searchParams.Geographies ?? [])
        {
            if (ring.Count == 0 || ring[^1].ToString() != g.ToString())
                ring.Add(g);
        }

        if (ring.Select(g => g.ToString()).Distinct().Count() < 3)
            throw new InvalidShapeException("Draw a larger shape: at least 3 distinct points are needed.");

        if (ring[0].ToString() != ring[^1].ToString())
            ring.Add(ring[0]);

        var bboxWkt = $"POLYGON(({string.Join(" , ", ring)}))";
        return engine.GetValidGeography(bboxWkt);
    }

    // Uses the box the page sent, and works it out from the points if it is missing.
    private static (decimal MinLat, decimal MinLng, decimal MaxLat, decimal MaxLng) BoundsOf(ApiGeographyInformation p)
    {
        if (p.MinLat < p.MaxLat && p.MinLng < p.MaxLng)
            return (p.MinLat, p.MinLng, p.MaxLat, p.MaxLng);

        return (p.Geographies.Min(g => g.Latitude), p.Geographies.Min(g => g.Longitude),
                p.Geographies.Max(g => g.Latitude), p.Geographies.Max(g => g.Longitude));
    }
}
