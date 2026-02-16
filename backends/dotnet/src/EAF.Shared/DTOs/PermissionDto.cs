using System.Text.Json.Serialization;

namespace EAF.Shared.DTOs;

/// <summary>
/// Represents a granular permission that can be assigned to a role.
/// </summary>
public sealed record PermissionDto
{
    [JsonPropertyName("id")]
    public required Guid Id { get; init; }

    [JsonPropertyName("name")]
    public required string Name { get; init; }

    [JsonPropertyName("displayName")]
    public required string DisplayName { get; init; }

    [JsonPropertyName("module")]
    public required string Module { get; init; }

    [JsonPropertyName("isSystem")]
    public required bool IsSystem { get; init; }
}
