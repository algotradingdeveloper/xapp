using System.Text.Json.Serialization;

namespace EAF.Shared.Responses;

/// <summary>
/// Response containing authentication tokens after a successful login or token refresh.
/// </summary>
public sealed record TokenResponse
{
    [JsonPropertyName("accessToken")]
    public required string AccessToken { get; init; }

    [JsonPropertyName("refreshToken")]
    public required string RefreshToken { get; init; }

    /// <summary>
    /// Token lifetime in seconds.
    /// </summary>
    [JsonPropertyName("expiresIn")]
    public required int ExpiresIn { get; init; }

    [JsonPropertyName("tokenType")]
    public string TokenType { get; init; } = "Bearer";

    /// <summary>
    /// Indicates that multi-factor authentication is required to complete login.
    /// When true, the client must submit an MFA code using the <see cref="MfaToken"/>.
    /// </summary>
    [JsonPropertyName("mfaRequired")]
    public bool MfaRequired { get; init; }

    /// <summary>
    /// Temporary token used to complete MFA verification. Only present when <see cref="MfaRequired"/> is true.
    /// </summary>
    [JsonPropertyName("mfaToken")]
    public string? MfaToken { get; init; }
}
