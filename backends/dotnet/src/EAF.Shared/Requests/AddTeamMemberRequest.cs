using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace EAF.Shared.Requests;

/// <summary>
/// Request to add a user as a member of a team.
/// </summary>
public sealed record AddTeamMemberRequest
{
    [Required]
    [JsonPropertyName("userId")]
    public required Guid UserId { get; init; }

    /// <summary>
    /// The role to assign within the team. Valid values: "member", "lead", "admin".
    /// Defaults to "member" if not specified.
    /// </summary>
    [JsonPropertyName("role")]
    public string Role { get; init; } = "member";
}
