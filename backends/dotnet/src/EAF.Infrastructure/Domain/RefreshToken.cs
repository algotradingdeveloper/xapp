using EAF.Core.Abstractions;

namespace EAF.Infrastructure.Domain;

/// <summary>
/// Represents a refresh token issued to a user for obtaining new access tokens.
/// The actual token value is never stored; only its SHA-256 hash is persisted.
/// </summary>
public sealed class RefreshToken : IAuditableEntity
{
    public Guid Id { get; set; }

    /// <summary>
    /// The identifier of the user this refresh token was issued to.
    /// </summary>
    public Guid UserId { get; set; }

    /// <summary>
    /// SHA-256 hash of the refresh token value. Used for lookup and validation
    /// without storing the plaintext token.
    /// </summary>
    public string TokenHash { get; set; } = string.Empty;

    /// <summary>
    /// The UTC timestamp at which this refresh token expires and can no longer be exchanged.
    /// </summary>
    public DateTimeOffset ExpiresAt { get; set; }

    /// <summary>
    /// The UTC timestamp at which this refresh token was revoked, or <c>null</c> if still active.
    /// </summary>
    public DateTimeOffset? RevokedAt { get; set; }

    /// <summary>
    /// Optional device or user-agent information captured when the token was issued.
    /// </summary>
    public string? DeviceInfo { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset? UpdatedAt { get; set; }
}
