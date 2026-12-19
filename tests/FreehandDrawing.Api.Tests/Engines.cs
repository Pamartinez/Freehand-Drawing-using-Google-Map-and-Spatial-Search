using FreehandDrawing.Api.Spatial;

namespace FreehandDrawing.Api.Tests;

public static class Engines
{
    public static bool SqlAvailable { get; } = OperatingSystem.IsWindows() && SqlGeographyEngine.IsAvailable();

    public static ISpatialEngine Get(string name) => name switch
    {
        "nts" => new NtsEngine(),
        "sql" => new SqlGeographyEngine(),
        _ => throw new ArgumentException(name)
    };
}

public static class EngineData
{
    public static IEnumerable<object[]> All()
    {
        yield return ["nts"];
        if (Engines.SqlAvailable) yield return ["sql"];
    }
}
