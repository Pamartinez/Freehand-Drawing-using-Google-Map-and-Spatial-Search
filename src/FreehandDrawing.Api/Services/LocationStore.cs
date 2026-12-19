using System.Text.Json;
using FreehandDrawing.Api.Models;

namespace FreehandDrawing.Api.Services;

public sealed class LocationStore(IReadOnlyList<Location> locations)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public IReadOnlyList<Location> All => locations;

    public static LocationStore Load(string path)
    {
        using var stream = File.OpenRead(path);
        var items = JsonSerializer.Deserialize<List<Location>>(stream, Json)
                    ?? throw new InvalidDataException($"{path} is empty.");
        return new LocationStore(items);
    }
}
