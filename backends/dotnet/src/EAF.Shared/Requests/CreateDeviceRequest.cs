using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace EAF.Shared.Requests;

/// <summary>
/// Request to register a new device for the current user.
/// </summary>
public sealed record CreateDeviceRequest
{
    [Required]
    [StringLength(200, MinimumLength = 1)]
    [JsonPropertyName("name")]
    public required string Name { get; init; }

    [Required]
    [StringLength(100)]
    [JsonPropertyName("deviceType")]
    public required string DeviceType { get; init; }

    [Required]
    [StringLength(100)]
    [JsonPropertyName("platform")]
    public required string Platform { get; init; }

    [Required]
    [StringLength(500)]
    [JsonPropertyName("deviceIdentifier")]
    public required string DeviceIdentifier { get; init; }

    [JsonPropertyName("metadata")]
    public Dictionary<string, object>? Metadata { get; init; }
}
