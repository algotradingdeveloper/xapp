using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace EAF.Shared.Requests;

/// <summary>
/// Request to update an existing device's information.
/// </summary>
public sealed record UpdateDeviceRequest
{
    [StringLength(200, MinimumLength = 1)]
    [JsonPropertyName("name")]
    public string? Name { get; init; }

    [JsonPropertyName("metadata")]
    public Dictionary<string, object>? Metadata { get; init; }
}
