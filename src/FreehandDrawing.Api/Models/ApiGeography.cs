using System.Globalization;

namespace FreehandDrawing.Api.Models;

public class ApiGeography
{
    public decimal Latitude { get; set; }
    public decimal Longitude { get; set; }

    // WKT order: longitude first. Invariant culture so "-97,89" never ends up in the string.
    public override string ToString() => string.Create(CultureInfo.InvariantCulture, $"{Longitude} {Latitude}");
}
