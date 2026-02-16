using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace EAF.Shared.Requests;

/// <summary>
/// Request to change the authenticated user's password.
/// </summary>
public sealed record ChangePasswordRequest
{
    [Required]
    [JsonPropertyName("currentPassword")]
    public required string CurrentPassword { get; init; }

    [Required]
    [StringLength(128, MinimumLength = 8)]
    [JsonPropertyName("newPassword")]
    public required string NewPassword { get; init; }
}
