using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace EAF.Shared.Requests;

/// <summary>
/// Request to update an existing organization's details.
/// </summary>
public sealed record UpdateOrganizationRequest
{
    [StringLength(200, MinimumLength = 2)]
    [JsonPropertyName("name")]
    public string? Name { get; init; }

    [StringLength(200, MinimumLength = 2)]
    [JsonPropertyName("displayName")]
    public string? DisplayName { get; init; }

    [JsonPropertyName("subscriptionTier")]
    public string? SubscriptionTier { get; init; }

    [Range(1, 100_000)]
    [JsonPropertyName("maxUsers")]
    public int? MaxUsers { get; init; }

    [Range(1, 10_000)]
    [JsonPropertyName("maxTeams")]
    public int? MaxTeams { get; init; }

    [JsonPropertyName("settings")]
    public Dictionary<string, object>? Settings { get; init; }
}
