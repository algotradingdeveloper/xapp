using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace EAF.Shared.Requests;

/// <summary>
/// Request to create a new team within an organization.
/// </summary>
public sealed record CreateTeamRequest
{
    [Required]
    [StringLength(200, MinimumLength = 2)]
    [JsonPropertyName("name")]
    public required string Name { get; init; }

    [StringLength(1000)]
    [JsonPropertyName("description")]
    public string? Description { get; init; }
}
