using System.Text.Json.Serialization;

namespace EAF.Shared.DTOs;

/// <summary>
/// Represents a user in the system.
/// </summary>
public sealed record UserDto
{
    [JsonPropertyName("id")]
    public required Guid Id { get; init; }

    [JsonPropertyName("organizationId")]
    public required Guid OrganizationId { get; init; }

    [JsonPropertyName("username")]
    public required string Username { get; init; }

    [JsonPropertyName("email")]
    public required string Email { get; init; }

    [JsonPropertyName("firstName")]
    public required string FirstName { get; init; }

    [JsonPropertyName("lastName")]
    public required string LastName { get; init; }

    [JsonPropertyName("isActive")]
    public required bool IsActive { get; init; }

    [JsonPropertyName("isSuperAdmin")]
    public required bool IsSuperAdmin { get; init; }

    [JsonPropertyName("mfaEnabled")]
    public required bool MfaEnabled { get; init; }

    [JsonPropertyName("emailVerified")]
    public required bool EmailVerified { get; init; }

    [JsonPropertyName("createdAt")]
    public required DateTimeOffset CreatedAt { get; init; }

    [JsonPropertyName("updatedAt")]
    public required DateTimeOffset UpdatedAt { get; init; }
}
