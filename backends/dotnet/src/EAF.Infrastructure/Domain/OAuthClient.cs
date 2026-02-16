using EAF.Core.Abstractions;

namespace EAF.Infrastructure.Domain;

/// <summary>
/// Represents a registered OAuth 2.0 / OpenID Connect client application.
/// </summary>
public sealed class OAuthClient : IAuditableEntity
{
    public Guid Id { get; set; }

    /// <summary>
    /// The public client identifier used in OAuth flows.
    /// </summary>
    public string ClientId { get; set; } = string.Empty;

    /// <summary>
    /// SHA-256 hash of the client secret. Null for public clients.
    /// </summary>
    public string? ClientSecretHash { get; set; }

    /// <summary>
    /// Human-readable display name for this client application.
    /// </summary>
    public string Name { get; set; } = string.Empty;

    /// <summary>
    /// Allowed redirect URIs for this client. The authorization server validates
    /// that the redirect_uri in authorization requests matches one of these.
    /// </summary>
    public List<string> RedirectUris { get; set; } = [];

    /// <summary>
    /// OAuth grant types this client is allowed to use (e.g., "authorization_code", "client_credentials").
    /// </summary>
    public List<string> AllowedGrantTypes { get; set; } = [];

    /// <summary>
    /// OAuth scopes this client is allowed to request.
    /// </summary>
    public List<string> AllowedScopes { get; set; } = [];

    /// <summary>
    /// Whether this client is currently active and allowed to authenticate.
    /// </summary>
    public bool IsActive { get; set; } = true;

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset? UpdatedAt { get; set; }
}
