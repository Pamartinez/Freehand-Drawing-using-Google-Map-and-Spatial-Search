using System.Data.SqlTypes;
using Microsoft.SqlServer.Types;

namespace FreehandDrawing.Api.Spatial;

// The engine from the article. Needs the native SqlServerSpatial170.dll, which ships for Windows only.
public sealed class SqlGeographyEngine : ISpatialEngine
{
    private const int Srid = 4326;

    public string Name => "SqlGeography";

    public static bool IsAvailable()
    {
        try
        {
            return SqlGeography.Point(0, 0, Srid).STIsValid().IsTrue;
        }
        catch (Exception e) when (e is DllNotFoundException or BadImageFormatException or TypeInitializationException)
        {
            return false;
        }
    }

    public string GetValidGeography(string area)
    {
        var bboxWkt = SqlGeography.STGeomFromText(new SqlChars(area), Srid);

        var g = bboxWkt.MakeValid();
        var g2 = g.ReorientObject();

        var geographyReturn = g.STArea() > g2.STArea() ? g2 : g;
        return geographyReturn.STAsText().ToSqlString().Value;
    }

    public IAreaMatcher BuildMatcher(string validArea) =>
        new Matcher(SqlGeography.STGeomFromText(new SqlChars(validArea), Srid));

    private sealed class Matcher(SqlGeography polygon) : IAreaMatcher
    {
        public bool Intersects(double latitude, double longitude) =>
            polygon.STIntersects(SqlGeography.Point(latitude, longitude, Srid)).IsTrue;
    }
}
