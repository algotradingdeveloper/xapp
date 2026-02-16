using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace EAF.Shared.Requests;

/// <summary>
/// Request to update an existing team's details.
/// </summary>
public sealed record UpdateTeamRequest
{
    [StringLength(200, MinimumLength = 2)]
    [JsonPropertyName("name")]
    public string? Name { get; init; }

    [StringLength(1000)]
    [JsonPropertyName("description")]
    public string? Description { get; init; }
}
