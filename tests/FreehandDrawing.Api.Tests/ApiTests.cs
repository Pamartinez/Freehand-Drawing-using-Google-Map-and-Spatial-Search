using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace FreehandDrawing.Api.Tests;

public class ApiTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
{
    private const string Square = """
        {"minLat":30.30,"minLng":-97.90,"maxLat":30.32,"maxLng":-97.88,
         "geographies":[{"latitude":30.30,"longitude":-97.90},{"latitude":30.32,"longitude":-97.90},
                        {"latitude":30.32,"longitude":-97.88},{"latitude":30.30,"longitude":-97.88}]}
        """;

    private HttpClient Client(string engine) =>
        factory.WithWebHostBuilder(b => b.UseSetting("Spatial:Engine", engine)).CreateClient();

    [Theory, MemberData(nameof(EngineData.All), MemberType = typeof(EngineData))]
    public async Task Search_returns_matches_as_json(string engine)
    {
        var response = await Client(engine).PostAsync("/api/search", new StringContent(Square, System.Text.Encoding.UTF8, "application/json"));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(body.GetProperty("count").GetInt32(), body.GetProperty("matches").GetArrayLength());
    }

    [Fact]
    public async Task Too_small_a_shape_is_a_400_with_a_message()
    {
        var tiny = """{"geographies":[{"latitude":30.3,"longitude":-97.9},{"latitude":30.4,"longitude":-97.9}]}""";
        var response = await Client("nts").PostAsync("/api/search", new StringContent(tiny, System.Text.Encoding.UTF8, "application/json"));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("3 distinct points", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Info_reports_the_engine()
    {
        var body = await Client("nts").GetFromJsonAsync<JsonElement>("/api/info");
        Assert.Equal("NetTopologySuite", body.GetProperty("engine").GetString());
    }
}
