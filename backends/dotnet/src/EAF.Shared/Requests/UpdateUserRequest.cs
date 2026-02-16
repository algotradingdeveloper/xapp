using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace EAF.Shared.Requests;

/// <summary>
/// Request to update an existing user's profile information.
/// </summary>
public sealed record UpdateUserRequest
{
    [StringLength(100, MinimumLength = 3)]
    [JsonPropertyName("username")]
    public string? Username { get; init; }

    [StringLength(100, MinimumLength = 1)]
    [JsonPropertyName("firstName")]
    public string? FirstName { get; init; }

    [StringLength(100, MinimumLength = 1)]
    [JsonPropertyName("lastName")]
    public string? LastName { get; init; }

    [EmailAddress]
    [JsonPropertyName("email")]
    public string? Email { get; init; }
}
