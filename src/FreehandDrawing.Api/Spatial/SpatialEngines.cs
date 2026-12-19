namespace FreehandDrawing.Api.Spatial;

public static class SpatialEngines
{
    // mode: "auto" (SqlGeography when it loads, else NTS), "sql", or "nts".
    public static ISpatialEngine Create(string? mode)
    {
        switch (mode?.ToLowerInvariant())
        {
            case "nts":
                return new NtsEngine();
            case "sql":
                return new SqlGeographyEngine();
            default:
                return OperatingSystem.IsWindows() && SqlGeographyEngine.IsAvailable()
                    ? new SqlGeographyEngine()
                    : new NtsEngine();
        }
    }
}
