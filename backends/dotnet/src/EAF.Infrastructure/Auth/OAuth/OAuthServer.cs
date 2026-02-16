using System.Security.Cryptography;
using System.Text;
using EAF.Infrastructure.Domain;
using EAF.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace EAF.Infrastructure.Auth.OAuth;

/// <summary>
/// Core OAuth 2.0 server logic that manages client validation, authorization code issuance,
/// and token exchange. Supports the authorization code flow (with PKCE) and client credentials.
/// </summary>
public sealed class OAuthServer
{
    private const int AuthorizationCodeLifetimeSeconds = 600; // 10 minutes

    private readonly EafDbContext _dbContext;
    private readonly ILogger<OAuthServer> _logger;

    public OAuthServer(EafDbContext dbContext, ILogger<OAuthServer> logger)
    {
        _dbContext = dbContext ?? throw new ArgumentNullException(nameof(dbContext));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <summary>
    /// Validates an OAuth client by its <paramref name="clientId"/> and optionally its secret.
    /// </summary>
    /// <param name="clientId">The public client identifier.</param>
    /// <param name="clientSecret">The client secret (null for public clients).</param>
    /// <param name="ct">A cancellation token to observe.</param>
    /// <returns>The validated <see cref="OAuthClient"/>, or <c>null</c> if validation fails.</returns>
    public async Task<OAuthClient?> ValidateClientAsync(
        string clientId,
        string? clientSecret = null,
        CancellationToken ct = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(clientId);

        var client = await _dbContext.OAuthClients
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.ClientId == clientId && c.IsActive, ct);

        if (client is null)
        {
            _logger.LogDebug("OAuth client not found: {ClientId}", clientId);
            return null;
        }

        // If the client has a secret configured, validate it.
        if (!string.IsNullOrEmpty(client.ClientSecretHash))
        {
            if (string.IsNullOrEmpty(clientSecret))
            {
                _logger.LogDebug("OAuth client {ClientId} requires a secret but none provided", clientId);
                return null;
            }

            var secretHash = ComputeSha256Hash(clientSecret);
            if (!string.Equals(client.ClientSecretHash, secretHash, StringComparison.Ordinal))
            {
                _logger.LogDebug("OAuth client {ClientId} secret mismatch", clientId);
                return null;
            }
        }

        return client;
    }

    /// <summary>
    /// Creates an authorization code for the given client and user.
    /// </summary>
    public async Task<string> CreateAuthorizationCodeAsync(
        string clientId,
        Guid userId,
        string redirectUri,
        IEnumerable<string> scopes,
        string? codeChallenge = null,
        string? codeChallengeMethod = null,
        CancellationToken ct = default)
    {
        var code = GenerateRandomCode();

        var authorizationCode = new AuthorizationCode
        {
            Id = Guid.NewGuid(),
            Code = code,
            ClientId = clientId,
            UserId = userId,
            RedirectUri = redirectUri,
            Scopes = scopes.ToList(),
            CodeChallenge = codeChallenge,
            CodeChallengeMethod = codeChallengeMethod,
            ExpiresAt = DateTimeOffset.UtcNow.AddSeconds(AuthorizationCodeLifetimeSeconds),
            IsUsed = false
        };

        _dbContext.AuthorizationCodes.Add(authorizationCode);
        await _dbContext.SaveChangesAsync(ct);

        _logger.LogDebug(
            "Created authorization code for client {ClientId}, user {UserId}",
            clientId, userId);

        return code;
    }

    /// <summary>
    /// Exchanges an authorization code for user context. Returns the code entity if valid.
    /// Validates PKCE code verifier when the code was issued with a code challenge.
    /// </summary>
    public async Task<AuthorizationCode?> ExchangeAuthorizationCodeAsync(
        string code,
        string clientId,
        string redirectUri,
        string? codeVerifier = null,
        CancellationToken ct = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(code);

        var authCode = await _dbContext.AuthorizationCodes
            .FirstOrDefaultAsync(
                c => c.Code == code
                     && c.ClientId == clientId
                     && !c.IsUsed
                     && c.ExpiresAt > DateTimeOffset.UtcNow,
                ct);

        if (authCode is null)
        {
            _logger.LogDebug("Authorization code not found or expired for client {ClientId}", clientId);
            return null;
        }

        // Validate redirect URI matches.
        if (!string.Equals(authCode.RedirectUri, redirectUri, StringComparison.Ordinal))
        {
            _logger.LogWarning("Authorization code redirect URI mismatch for client {ClientId}", clientId);
            return null;
        }

        // Validate PKCE if code challenge was provided.
        if (!string.IsNullOrEmpty(authCode.CodeChallenge))
        {
            if (string.IsNullOrEmpty(codeVerifier))
            {
                _logger.LogWarning("PKCE code verifier required but not provided for client {ClientId}", clientId);
                return null;
            }

            if (!ValidateCodeVerifier(codeVerifier, authCode.CodeChallenge, authCode.CodeChallengeMethod))
            {
                _logger.LogWarning("PKCE code verifier validation failed for client {ClientId}", clientId);
                return null;
            }
        }

        // Mark as used (single-use).
        authCode.IsUsed = true;
        await _dbContext.SaveChangesAsync(ct);

        return authCode;
    }

    /// <summary>
    /// Validates a PKCE code verifier against the stored code challenge.
    /// </summary>
    private static bool ValidateCodeVerifier(string codeVerifier, string codeChallenge, string? method)
    {
        if (string.Equals(method, "S256", StringComparison.OrdinalIgnoreCase))
        {
            var hash = SHA256.HashData(Encoding.ASCII.GetBytes(codeVerifier));
            var computed = Base64UrlEncode(hash);
            return string.Equals(computed, codeChallenge, StringComparison.Ordinal);
        }

        // "plain" method (or unspecified).
        return string.Equals(codeVerifier, codeChallenge, StringComparison.Ordinal);
    }

    private static string GenerateRandomCode()
    {
        var bytes = RandomNumberGenerator.GetBytes(32);
        return Base64UrlEncode(bytes);
    }

    private static string Base64UrlEncode(byte[] bytes)
    {
        return Convert.ToBase64String(bytes)
            .TrimEnd('=')
            .Replace('+', '-')
            .Replace('/', '_');
    }

    private static string ComputeSha256Hash(string input)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(input));
        return Convert.ToBase64String(bytes);
    }
}
