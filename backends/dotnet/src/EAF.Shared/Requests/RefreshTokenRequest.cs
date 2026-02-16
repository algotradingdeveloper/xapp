using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace EAF.Shared.Requests;

/// <summary>
/// Request to refresh an expired access token using a valid refresh token.
/// </summary>
public sealed record RefreshTokenRequest
{
    [Required]
    [JsonPropertyName("refreshToken")]
    public required string RefreshToken { get; init; }
}
