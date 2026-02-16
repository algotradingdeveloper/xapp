namespace EAF.Infrastructure.Auth;

/// <summary>
/// Configuration options for JWT token generation and validation.
/// Bind this from <c>appsettings.json</c> under the <c>"Jwt"</c> section.
/// </summary>
public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    /// <summary>
    /// The symmetric signing key used for HMAC-SHA256 token signatures.
    /// Must be at least 32 characters (256 bits) for HS256.
    /// </summary>
    public string Secret { get; set; } = string.Empty;

    /// <summary>
    /// The issuer claim (iss) embedded in generated tokens.
    /// </summary>
    public string Issuer { get; set; } = "eaf";

    /// <summary>
    /// The audience claim (aud) embedded in generated tokens.
    /// </summary>
    public string Audience { get; set; } = "eaf-api";

    /// <summary>
    /// Lifetime of access tokens in minutes. Defaults to 15 minutes.
    /// </summary>
    public int AccessTokenExpiryMinutes { get; set; } = 15;

    /// <summary>
    /// Lifetime of refresh tokens in days. Defaults to 30 days.
    /// </summary>
    public int RefreshTokenExpiryDays { get; set; } = 30;
}
