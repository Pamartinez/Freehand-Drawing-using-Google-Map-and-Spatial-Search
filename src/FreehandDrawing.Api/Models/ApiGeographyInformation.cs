namespace FreehandDrawing.Api.Models;

public class ApiGeographyInformation
{
    public decimal MinLat { get; set; }
    public decimal MinLng { get; set; }
    public decimal MaxLat { get; set; }
    public decimal MaxLng { get; set; }

    public List<ApiGeography> Geographies { get; set; } = [];
}
