using EAF.Core.Abstractions;

namespace EAF.Infrastructure.Domain;

/// <summary>
/// Represents an OAuth 2.0 authorization code issued during the authorization code flow.
/// Authorization codes are single-use and short-lived.
/// </summary>
public sealed class AuthorizationCode : IEntity
{
    public Guid Id { get; set; }

    /// <summary>
    /// The authorization code string returned to the client via redirect.
    /// </summary>
    public string Code { get; set; } = string.Empty;

    /// <summary>
    /// The client identifier that requested this authorization code.
    /// </summary>
    public string ClientId { get; set; } = string.Empty;

    /// <summary>
    /// The user who authorized this code.
    /// </summary>
    public Guid UserId { get; set; }

    /// <summary>
    /// The redirect URI that was specified in the authorization request.
    /// Must match exactly when exchanging the code for tokens.
    /// </summary>
    public string RedirectUri { get; set; } = string.Empty;

    /// <summary>
    /// The scopes that were authorized by the user.
    /// </summary>
    public List<string> Scopes { get; set; } = [];

    /// <summary>
    /// The PKCE code challenge provided during the authorization request.
    /// Used to verify the code_verifier during the token exchange.
    /// </summary>
    public string? CodeChallenge { get; set; }

    /// <summary>
    /// The PKCE code challenge method (e.g., "S256" or "plain").
    /// </summary>
    public string? CodeChallengeMethod { get; set; }

    /// <summary>
    /// The UTC timestamp at which this authorization code expires.
    /// </summary>
    public DateTimeOffset ExpiresAt { get; set; }

    /// <summary>
    /// Whether this authorization code has already been exchanged for tokens.
    /// Authorization codes are single-use.
    /// </summary>
    public bool IsUsed { get; set; }
}
