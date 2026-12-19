using System.Globalization;
using FreehandDrawing.Api.Models;
using FreehandDrawing.Api.Services;

namespace FreehandDrawing.Api.Tests;

public class SearchServiceTests
{
    private static ApiGeography P(double lat, double lng) => new() { Latitude = (decimal)lat, Longitude = (decimal)lng };

    private static readonly Location Inside = new(1, "in", "x", 3, 500, 30.31m, -97.89m);
    private static readonly Location Outside = new(2, "out", "x", 3, 500, 30.40m, -97.50m);
    private static readonly Location NearEdge = new(3, "mid-bottom", "x", 3, 500, 30.302m, -97.89m);

    private static SearchService Service(string engine, params Location[] locations) =>
        new(Engines.Get(engine), new LocationStore(locations));

    private static ApiGeographyInformation Info(params ApiGeography[] points) => new() { Geographies = [.. points] };

    // Square around 30.31, -97.89, no closing point.
    private static ApiGeography[] Square() => [P(30.30, -97.90), P(30.32, -97.90), P(30.32, -97.88), P(30.30, -97.88)];

    [Theory, MemberData(nameof(EngineData.All), MemberType = typeof(EngineData))]
    public void Finds_points_inside_and_skips_points_outside(string engine)
    {
        var result = Service(engine, Inside, Outside, NearEdge).ApplyMapPolygon(Info(Square()));
        Assert.Equal([1, 3], result.Select(r => r.Id).Order());
    }

    [Theory, MemberData(nameof(EngineData.All), MemberType = typeof(EngineData))]
    public void Drawing_clockwise_or_counter_clockwise_gives_the_same_result(string engine)
    {
        var service = Service(engine, Inside, Outside, NearEdge);
        var a = service.ApplyMapPolygon(Info(Square()));
        var b = service.ApplyMapPolygon(Info(Square().Reverse().ToArray()));
        Assert.Equal(a.Select(r => r.Id), b.Select(r => r.Id));
        Assert.NotEmpty(a);
    }

    [Theory, MemberData(nameof(EngineData.All), MemberType = typeof(EngineData))]
    public void Closed_ring_works_the_same_as_open_ring(string engine)
    {
        var closed = Square().Append(P(30.30, -97.90)).ToArray();
        var result = Service(engine, Inside, Outside).ApplyMapPolygon(Info(closed));
        Assert.Equal([1], result.Select(r => r.Id));
    }

    [Theory, MemberData(nameof(EngineData.All), MemberType = typeof(EngineData))]
    public void Repeated_points_from_a_slow_mouse_are_ignored(string engine)
    {
        var pts = new List<ApiGeography> { Square()[0], Square()[0], Square()[1], Square()[1], Square()[2], Square()[3] };
        var result = Service(engine, Inside, Outside).ApplyMapPolygon(Info([.. pts]));
        Assert.Equal([1], result.Select(r => r.Id));
    }

    [Theory, MemberData(nameof(EngineData.All), MemberType = typeof(EngineData))]
    public void Self_crossing_stroke_is_repaired_and_still_searches(string engine)
    {
        // Bow tie: the two triangles are the area, the top-middle is not.
        var bow = Info(P(30.30, -97.90), P(30.32, -97.88), P(30.30, -97.88), P(30.32, -97.90));
        var west = new Location(10, "west triangle", "x", 1, 1, 30.310m, -97.895m);
        var east = new Location(11, "east triangle", "x", 1, 1, 30.310m, -97.885m);
        var top = new Location(12, "top middle", "x", 1, 1, 30.318m, -97.890m);
        var result = Service(engine, west, east, top).ApplyMapPolygon(bow);
        Assert.Equal([10, 11], result.Select(r => r.Id).Order());
    }

    [Theory, MemberData(nameof(EngineData.All), MemberType = typeof(EngineData))]
    public void Concave_shape_leaves_out_the_notch(string engine)
    {
        // U shape on a 0.03 degree grid around 30.30, -97.90.
        static ApiGeography G(double x, double y) => P(30.30 + y * 0.01, -97.90 + x * 0.01);
        var u = Info(G(0, 0), G(3, 0), G(3, 3), G(2, 3), G(2, 1), G(1, 1), G(1, 3), G(0, 3));
        var arm = new Location(20, "left arm", "x", 1, 1, 30.325m, -97.895m);
        var notch = new Location(21, "notch", "x", 1, 1, 30.325m, -97.885m);
        var bottom = new Location(22, "base", "x", 1, 1, 30.3025m, -97.8850m);
        var result = Service(engine, arm, notch, bottom).ApplyMapPolygon(u);
        Assert.Equal([20, 22], result.Select(r => r.Id).Order());
    }

    [Theory, MemberData(nameof(EngineData.All), MemberType = typeof(EngineData))]
    public void Fewer_than_three_distinct_points_is_rejected(string engine)
    {
        var service = Service(engine, Inside);
        Assert.Throws<InvalidShapeException>(() => service.ApplyMapPolygon(Info(P(30.30, -97.90), P(30.32, -97.90))));
        Assert.Throws<InvalidShapeException>(() => service.ApplyMapPolygon(Info(P(30.30, -97.90), P(30.32, -97.90), P(30.30, -97.90))));
        Assert.Throws<InvalidShapeException>(() => service.ApplyMapPolygon(Info()));
    }

    [Theory, MemberData(nameof(EngineData.All), MemberType = typeof(EngineData))]
    public void Missing_bounding_box_is_worked_out_from_the_points(string engine)
    {
        var info = Info(Square());
        info.MinLat = info.MinLng = info.MaxLat = info.MaxLng = 0;
        Assert.Equal([1], Service(engine, Inside, Outside).ApplyMapPolygon(info).Select(r => r.Id));
    }

    [Theory, MemberData(nameof(EngineData.All), MemberType = typeof(EngineData))]
    public void Wkt_does_not_depend_on_the_machine_culture(string engine)
    {
        var previous = CultureInfo.CurrentCulture;
        try
        {
            CultureInfo.CurrentCulture = new CultureInfo("de-DE");
            var service = Service(engine, Inside, Outside);
            Assert.Equal([1], service.ApplyMapPolygon(Info(Square())).Select(r => r.Id));
            Assert.DoesNotContain("30,3", service.ValidatePolygonIntersects(Info(Square())));
        }
        finally
        {
            CultureInfo.CurrentCulture = previous;
        }
    }
}
