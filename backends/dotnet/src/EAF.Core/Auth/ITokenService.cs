using System.Security.Claims;

namespace EAF.Core.Auth;

/// <summary>
/// Provides token generation, validation, and revocation operations for JWT-based authentication.
/// </summary>
public interface ITokenService
{
    /// <summary>
    /// Generates a short-lived access token containing the specified user claims.
    /// </summary>
    /// <param name="claims">The claims to embed in the access token (e.g., user ID, roles).</param>
    /// <param name="ct">A cancellation token to observe.</param>
    /// <returns>The generated access token string.</returns>
    Task<string> GenerateAccessTokenAsync(IEnumerable<Claim> claims, CancellationToken ct = default);

    /// <summary>
    /// Generates a long-lived refresh token that can be exchanged for a new access token.
    /// </summary>
    /// <param name="userId">The unique identifier of the user the refresh token is issued to.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    /// <returns>The generated refresh token string.</returns>
    Task<string> GenerateRefreshTokenAsync(Guid userId, CancellationToken ct = default);

    /// <summary>
    /// Validates a refresh token and returns the associated user identifier if valid.
    /// </summary>
    /// <param name="refreshToken">The refresh token to validate.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    /// <returns>The user identifier if the token is valid; otherwise, <c>null</c>.</returns>
    Task<Guid?> ValidateRefreshTokenAsync(string refreshToken, CancellationToken ct = default);

    /// <summary>
    /// Revokes a refresh token, preventing it from being used to obtain new access tokens.
    /// </summary>
    /// <param name="refreshToken">The refresh token to revoke.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    Task RevokeRefreshTokenAsync(string refreshToken, CancellationToken ct = default);
}
