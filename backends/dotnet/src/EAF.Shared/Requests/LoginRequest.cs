using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace EAF.Shared.Requests;

/// <summary>
/// Request to authenticate a user with email and password.
/// </summary>
public sealed record LoginRequest
{
    [Required]
    [EmailAddress]
    [JsonPropertyName("email")]
    public required string Email { get; init; }

    [Required]
    [JsonPropertyName("password")]
    public required string Password { get; init; }

    /// <summary>
    /// Optional device information for device tracking and trust management.
    /// </summary>
    [JsonPropertyName("deviceInfo")]
    public object? DeviceInfo { get; init; }
}
