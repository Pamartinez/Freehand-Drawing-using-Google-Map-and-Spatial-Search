using NetTopologySuite.Geometries;
using NetTopologySuite.Geometries.Prepared;
using NetTopologySuite.Geometries.Utilities;
using NetTopologySuite.IO;

namespace FreehandDrawing.Api.Spatial;

// Cross-platform engine. Planar maths, so winding order cannot flip the polygon inside out.
public sealed class NtsEngine : ISpatialEngine
{
    public string Name => "NetTopologySuite";

    public string GetValidGeography(string area)
    {
        var geometry = new WKTReader().Read(area);
        return GeometryFixer.Fix(geometry).AsText();
    }

    public IAreaMatcher BuildMatcher(string validArea) =>
        new Matcher(PreparedGeometryFactory.Prepare(new WKTReader().Read(validArea)));

    private sealed class Matcher(IPreparedGeometry polygon) : IAreaMatcher
    {
        public bool Intersects(double latitude, double longitude) =>
            polygon.Intersects(GeometryFactory.Default.CreatePoint(new Coordinate(longitude, latitude)));
    }
}
