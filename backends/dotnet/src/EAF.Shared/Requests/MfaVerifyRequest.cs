using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace EAF.Shared.Requests;

/// <summary>
/// Request to verify a multi-factor authentication code during login.
/// </summary>
public sealed record MfaVerifyRequest
{
    [Required]
    [StringLength(10, MinimumLength = 6)]
    [JsonPropertyName("code")]
    public required string Code { get; init; }

    /// <summary>
    /// The temporary MFA token received from the login response when MFA is required.
    /// </summary>
    [Required]
    [JsonPropertyName("mfaToken")]
    public required string MfaToken { get; init; }
}
