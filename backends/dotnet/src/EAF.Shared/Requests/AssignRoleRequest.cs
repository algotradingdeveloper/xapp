using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace EAF.Shared.Requests;

/// <summary>
/// Request to assign a role to a user.
/// </summary>
public sealed record AssignRoleRequest
{
    [Required]
    [JsonPropertyName("roleId")]
    public required Guid RoleId { get; init; }
}
