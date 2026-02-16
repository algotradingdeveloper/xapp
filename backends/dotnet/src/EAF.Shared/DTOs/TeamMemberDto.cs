using System.Text.Json.Serialization;

namespace EAF.Shared.DTOs;

/// <summary>
/// Represents a member of a team with their role.
/// </summary>
public sealed record TeamMemberDto
{
    [JsonPropertyName("userId")]
    public required Guid UserId { get; init; }

    [JsonPropertyName("username")]
    public required string Username { get; init; }

    [JsonPropertyName("email")]
    public required string Email { get; init; }

    [JsonPropertyName("firstName")]
    public required string FirstName { get; init; }

    [JsonPropertyName("lastName")]
    public required string LastName { get; init; }

    /// <summary>
    /// The member's role within the team: "member", "lead", or "admin".
    /// </summary>
    [JsonPropertyName("role")]
    public required string Role { get; init; }

    [JsonPropertyName("joinedAt")]
    public required DateTimeOffset JoinedAt { get; init; }
}
