using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using EAF.Core.Auth;
using EAF.Infrastructure.Domain;
using EAF.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace EAF.Infrastructure.Auth;

/// <summary>
/// JWT-based implementation of <see cref="ITokenService"/>.
/// Generates signed access tokens using HMAC-SHA256, and cryptographically random refresh tokens
/// whose SHA-256 hashes are persisted in the database for validation and revocation.
/// </summary>
public sealed class JwtTokenService : ITokenService
{
    private readonly JwtOptions _options;
    private readonly EafDbContext _dbContext;
    private readonly ILogger<JwtTokenService> _logger;
    private readonly SigningCredentials _signingCredentials;

    public JwtTokenService(
        IOptions<JwtOptions> options,
        EafDbContext dbContext,
        ILogger<JwtTokenService> logger)
    {
        ArgumentNullException.ThrowIfNull(options?.Value);

        _options = options.Value;
        _dbContext = dbContext ?? throw new ArgumentNullException(nameof(dbContext));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));

        var keyBytes = Encoding.UTF8.GetBytes(_options.Secret);
        var securityKey = new SymmetricSecurityKey(keyBytes);
        _signingCredentials = new SigningCredentials(securityKey, SecurityAlgorithms.HmacSha256);
    }

    /// <inheritdoc />
    public Task<string> GenerateAccessTokenAsync(IEnumerable<Claim> claims, CancellationToken ct = default)
    {
        ArgumentNullException.ThrowIfNull(claims);

        var now = DateTime.UtcNow;
        var expires = now.AddMinutes(_options.AccessTokenExpiryMinutes);

        var tokenDescriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(claims),
            Expires = expires,
            NotBefore = now,
            IssuedAt = now,
            Issuer = _options.Issuer,
            Audience = _options.Audience,
            SigningCredentials = _signingCredentials
        };

        var handler = new JwtSecurityTokenHandler();
        var token = handler.CreateToken(tokenDescriptor);
        var tokenString = handler.WriteToken(token);

        _logger.LogDebug("Generated access token expiring at {Expiry}", expires);

        return Task.FromResult(tokenString);
    }

    /// <inheritdoc />
    public async Task<string> GenerateRefreshTokenAsync(Guid userId, CancellationToken ct = default)
    {
        // Generate a cryptographically random 64-byte token.
        var tokenBytes = RandomNumberGenerator.GetBytes(64);
        var tokenString = Convert.ToBase64String(tokenBytes);

        // Store only the SHA-256 hash.
        var tokenHash = ComputeSha256Hash(tokenString);

        var refreshToken = new RefreshToken
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            TokenHash = tokenHash,
            ExpiresAt = DateTimeOffset.UtcNow.AddDays(_options.RefreshTokenExpiryDays),
            CreatedAt = DateTimeOffset.UtcNow
        };

        _dbContext.RefreshTokens.Add(refreshToken);
        await _dbContext.SaveChangesAsync(ct);

        _logger.LogDebug(
            "Generated refresh token for user {UserId} expiring at {Expiry}",
            userId,
            refreshToken.ExpiresAt);

        return tokenString;
    }

    /// <inheritdoc />
    public async Task<Guid?> ValidateRefreshTokenAsync(string refreshToken, CancellationToken ct = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(refreshToken);

        var tokenHash = ComputeSha256Hash(refreshToken);

        var stored = await _dbContext.RefreshTokens
            .AsNoTracking()
            .FirstOrDefaultAsync(
                t => t.TokenHash == tokenHash
                     && t.RevokedAt == null
                     && t.ExpiresAt > DateTimeOffset.UtcNow,
                ct);

        if (stored is null)
        {
            _logger.LogDebug("Refresh token validation failed: token not found or expired");
            return null;
        }

        return stored.UserId;
    }

    /// <inheritdoc />
    public async Task RevokeRefreshTokenAsync(string refreshToken, CancellationToken ct = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(refreshToken);

        var tokenHash = ComputeSha256Hash(refreshToken);

        var stored = await _dbContext.RefreshTokens
            .FirstOrDefaultAsync(t => t.TokenHash == tokenHash && t.RevokedAt == null, ct);

        if (stored is null)
        {
            _logger.LogDebug("Refresh token revocation: token not found or already revoked");
            return;
        }

        stored.RevokedAt = DateTimeOffset.UtcNow;
        await _dbContext.SaveChangesAsync(ct);

        _logger.LogInformation("Revoked refresh token for user {UserId}", stored.UserId);
    }

    private static string ComputeSha256Hash(string input)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(input));
        return Convert.ToBase64String(bytes);
    }
}
