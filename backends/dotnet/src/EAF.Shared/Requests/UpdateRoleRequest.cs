using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace EAF.Shared.Requests;

/// <summary>
/// Request to update an existing role's details.
/// </summary>
public sealed record UpdateRoleRequest
{
    [StringLength(100, MinimumLength = 2)]
    [RegularExpression(@"^[a-zA-Z0-9_-]+$", ErrorMessage = "Role name must contain only letters, numbers, underscores, and hyphens.")]
    [JsonPropertyName("name")]
    public string? Name { get; init; }

    [StringLength(200, MinimumLength = 2)]
    [JsonPropertyName("displayName")]
    public string? DisplayName { get; init; }
}
