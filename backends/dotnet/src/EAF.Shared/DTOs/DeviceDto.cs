using System.Text.Json.Serialization;

namespace EAF.Shared.DTOs;

/// <summary>
/// Represents a registered device associated with a user or organization.
/// </summary>
public sealed record DeviceDto
{
    [JsonPropertyName("id")]
    public required Guid Id { get; init; }

    [JsonPropertyName("organizationId")]
    public required Guid OrganizationId { get; init; }

    [JsonPropertyName("userId")]
    public Guid? UserId { get; init; }

    [JsonPropertyName("name")]
    public required string Name { get; init; }

    [JsonPropertyName("deviceType")]
    public required string DeviceType { get; init; }

    [JsonPropertyName("platform")]
    public required string Platform { get; init; }

    [JsonPropertyName("deviceIdentifier")]
    public required string DeviceIdentifier { get; init; }

    [JsonPropertyName("isTrusted")]
    public required bool IsTrusted { get; init; }

    [JsonPropertyName("lastSeenAt")]
    public required DateTimeOffset? LastSeenAt { get; init; }

    [JsonPropertyName("metadata")]
    public Dictionary<string, object>? Metadata { get; init; }

    [JsonPropertyName("createdAt")]
    public required DateTimeOffset CreatedAt { get; init; }

    [JsonPropertyName("updatedAt")]
    public required DateTimeOffset UpdatedAt { get; init; }
}
