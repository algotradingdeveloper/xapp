using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace EAF.Shared.Requests;

/// <summary>
/// Request to create a new user within an organization.
/// </summary>
public sealed record CreateUserRequest
{
    [Required]
    [EmailAddress]
    [JsonPropertyName("email")]
    public required string Email { get; init; }

    [Required]
    [StringLength(100, MinimumLength = 3)]
    [JsonPropertyName("username")]
    public required string Username { get; init; }

    [Required]
    [StringLength(128, MinimumLength = 8)]
    [JsonPropertyName("password")]
    public required string Password { get; init; }

    [Required]
    [StringLength(100, MinimumLength = 1)]
    [JsonPropertyName("firstName")]
    public required string FirstName { get; init; }

    [Required]
    [StringLength(100, MinimumLength = 1)]
    [JsonPropertyName("lastName")]
    public required string LastName { get; init; }
}
