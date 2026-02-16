using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace EAF.Shared.Requests;

/// <summary>
/// Request to create a new organization (tenant).
/// </summary>
public sealed record CreateOrganizationRequest
{
    [Required]
    [StringLength(200, MinimumLength = 2)]
    [JsonPropertyName("name")]
    public required string Name { get; init; }

    [Required]
    [StringLength(200, MinimumLength = 2)]
    [RegularExpression(@"^[a-z0-9]+(?:-[a-z0-9]+)*$", ErrorMessage = "Slug must contain only lowercase letters, numbers, and hyphens.")]
    [JsonPropertyName("slug")]
    public required string Slug { get; init; }

    [Required]
    [StringLength(200, MinimumLength = 2)]
    [JsonPropertyName("displayName")]
    public required string DisplayName { get; init; }

    [JsonPropertyName("subscriptionTier")]
    public string? SubscriptionTier { get; init; }

    [Range(1, 100_000)]
    [JsonPropertyName("maxUsers")]
    public int? MaxUsers { get; init; }

    [Range(1, 10_000)]
    [JsonPropertyName("maxTeams")]
    public int? MaxTeams { get; init; }
}
