namespace EAF.Core.Auth;

/// <summary>
/// Provides multi-factor authentication (MFA) operations including secret generation,
/// QR code URI creation, and time-based one-time password (TOTP) code validation.
/// </summary>
public interface IMfaService
{
    /// <summary>
    /// Generates a new MFA secret for a user to configure in their authenticator application.
    /// </summary>
    /// <param name="userId">The unique identifier of the user to generate the secret for.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    /// <returns>The Base32-encoded secret string.</returns>
    Task<string> GenerateSecretAsync(Guid userId, CancellationToken ct = default);

    /// <summary>
    /// Generates an otpauth URI suitable for encoding as a QR code, which can be scanned
    /// by authenticator applications to configure TOTP.
    /// </summary>
    /// <param name="userId">The unique identifier of the user.</param>
    /// <param name="secret">The Base32-encoded MFA secret.</param>
    /// <param name="issuer">The issuer name to display in the authenticator application.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    /// <returns>The otpauth URI string for QR code generation.</returns>
    Task<string> GenerateQrCodeUriAsync(Guid userId, string secret, string issuer, CancellationToken ct = default);

    /// <summary>
    /// Validates a TOTP code submitted by the user against the stored secret.
    /// </summary>
    /// <param name="userId">The unique identifier of the user.</param>
    /// <param name="code">The TOTP code to validate.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    /// <returns><c>true</c> if the code is valid; otherwise, <c>false</c>.</returns>
    Task<bool> ValidateCodeAsync(Guid userId, string code, CancellationToken ct = default);
}
