using System.Text.Json.Serialization;

namespace EAF.Shared.Responses;

/// <summary>
/// Response containing the information needed to set up multi-factor authentication.
/// </summary>
public sealed record MfaSetupResponse
{
    /// <summary>
    /// The TOTP secret key for manual entry into an authenticator app.
    /// </summary>
    [JsonPropertyName("secret")]
    public required string Secret { get; init; }

    /// <summary>
    /// The otpauth:// URI for generating a QR code that authenticator apps can scan.
    /// </summary>
    [JsonPropertyName("qrCodeUri")]
    public required string QrCodeUri { get; init; }

    /// <summary>
    /// One-time recovery codes that can be used if the authenticator device is lost.
    /// These are shown only once and should be stored securely by the user.
    /// </summary>
    [JsonPropertyName("recoveryCodes")]
    public required List<string> RecoveryCodes { get; init; }
}
