using System.Text.Json.Serialization;

namespace EAF.Shared.Responses;

/// <summary>
/// Standardized error response returned by all API endpoints on failure.
/// </summary>
public sealed record ErrorResponse
{
    [JsonPropertyName("code")]
    public required string Code { get; init; }

    [JsonPropertyName("message")]
    public required string Message { get; init; }

    [JsonPropertyName("details")]
    public List<ErrorDetail>? Details { get; init; }

    /// <summary>
    /// Distributed tracing identifier for correlating this error across services.
    /// </summary>
    [JsonPropertyName("traceId")]
    public string? TraceId { get; init; }
}

/// <summary>
/// Represents a single validation or field-level error detail.
/// </summary>
public sealed record ErrorDetail
{
    [JsonPropertyName("field")]
    public required string Field { get; init; }

    [JsonPropertyName("message")]
    public required string Message { get; init; }
}
