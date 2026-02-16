using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace EAF.Shared.Requests;

/// <summary>
/// Request to create a new custom role within an organization.
/// </summary>
public sealed record CreateRoleRequest
{
    [Required]
    [StringLength(100, MinimumLength = 2)]
    [RegularExpression(@"^[a-zA-Z0-9_-]+$", ErrorMessage = "Role name must contain only letters, numbers, underscores, and hyphens.")]
    [JsonPropertyName("name")]
    public required string Name { get; init; }

    [Required]
    [StringLength(200, MinimumLength = 2)]
    [JsonPropertyName("displayName")]
    public required string DisplayName { get; init; }
}
