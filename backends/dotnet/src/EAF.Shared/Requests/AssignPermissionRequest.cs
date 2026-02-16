using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace EAF.Shared.Requests;

/// <summary>
/// Request to assign a permission to a role.
/// </summary>
public sealed record AssignPermissionRequest
{
    [Required]
    [JsonPropertyName("permissionId")]
    public required Guid PermissionId { get; init; }
}
