namespace FreehandDrawing.Api.Services;

public sealed class InvalidShapeException(string message) : Exception(message);
