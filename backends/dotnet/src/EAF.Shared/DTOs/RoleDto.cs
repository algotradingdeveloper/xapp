using System.Text.Json.Serialization;

namespace EAF.Shared.DTOs;

/// <summary>
/// Represents a role that can be assigned to users, optionally scoped to an organization.
/// </summary>
public sealed record RoleDto
{
    [JsonPropertyName("id")]
    public required Guid Id { get; init; }

    /// <summary>
    /// The organization this role belongs to. Null for system-level roles.
    /// </summary>
    [JsonPropertyName("organizationId")]
    public Guid? OrganizationId { get; init; }

    [JsonPropertyName("name")]
    public required string Name { get; init; }

    [JsonPropertyName("displayName")]
    public required string DisplayName { get; init; }

    [JsonPropertyName("isSystem")]
    public required bool IsSystem { get; init; }

    [JsonPropertyName("permissions")]
    public List<PermissionDto>? Permissions { get; init; }

    [JsonPropertyName("createdAt")]
    public required DateTimeOffset CreatedAt { get; init; }
}
