namespace FreehandDrawing.Api.Spatial;

public interface ISpatialEngine
{
    string Name { get; }

    // Takes a WKT polygon (longitude latitude) and returns a valid one, however it was drawn.
    string GetValidGeography(string area);

    IAreaMatcher BuildMatcher(string validArea);
}

public interface IAreaMatcher
{
    bool Intersects(double latitude, double longitude);
}
