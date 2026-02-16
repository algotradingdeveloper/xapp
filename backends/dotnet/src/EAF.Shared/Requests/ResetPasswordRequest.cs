using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace EAF.Shared.Requests;

/// <summary>
/// Request to reset a user's password using a valid reset token.
/// </summary>
public sealed record ResetPasswordRequest
{
    [Required]
    [JsonPropertyName("token")]
    public required string Token { get; init; }

    [Required]
    [StringLength(128, MinimumLength = 8)]
    [JsonPropertyName("newPassword")]
    public required string NewPassword { get; init; }
}
