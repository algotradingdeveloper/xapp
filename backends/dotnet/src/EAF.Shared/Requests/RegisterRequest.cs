using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace EAF.Shared.Requests;

/// <summary>
/// Request to register a new user account, optionally creating an organization.
/// </summary>
public sealed record RegisterRequest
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

    /// <summary>
    /// If provided, a new organization will be created and the user will be its admin.
    /// </summary>
    [StringLength(200, MinimumLength = 2)]
    [JsonPropertyName("organizationName")]
    public string? OrganizationName { get; init; }
}
