using System.Security.Cryptography;
using EAF.Core.Auth;
using EAF.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using OtpNet;

namespace EAF.Infrastructure.Auth;

/// <summary>
/// TOTP-based MFA service implementation using the OtpNet library.
/// Generates secrets, produces otpauth:// URIs for QR code scanning, and validates
/// time-based one-time passwords with a configurable verification window.
/// </summary>
public sealed class TotpMfaService : IMfaService
{
    private const int SecretLength = 20; // 160-bit secret per RFC 4226
    private const int VerificationWindow = 1; // Allow 1 step before/after for clock skew

    private readonly EafDbContext _dbContext;
    private readonly ILogger<TotpMfaService> _logger;

    public TotpMfaService(EafDbContext dbContext, ILogger<TotpMfaService> logger)
    {
        _dbContext = dbContext ?? throw new ArgumentNullException(nameof(dbContext));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public Task<string> GenerateSecretAsync(Guid userId, CancellationToken ct = default)
    {
        var secretBytes = RandomNumberGenerator.GetBytes(SecretLength);
        var base32Secret = Base32Encoding.ToString(secretBytes);

        _logger.LogDebug("Generated MFA secret for user {UserId}", userId);

        return Task.FromResult(base32Secret);
    }

    /// <inheritdoc />
    public Task<string> GenerateQrCodeUriAsync(
        Guid userId,
        string secret,
        string issuer,
        CancellationToken ct = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(secret);
        ArgumentException.ThrowIfNullOrWhiteSpace(issuer);

        var encodedIssuer = Uri.EscapeDataString(issuer);
        var label = Uri.EscapeDataString($"{issuer}:{userId}");

        var uri = $"otpauth://totp/{label}?secret={secret}&issuer={encodedIssuer}&algorithm=SHA1&digits=6&period=30";

        return Task.FromResult(uri);
    }

    /// <inheritdoc />
    public async Task<bool> ValidateCodeAsync(Guid userId, string code, CancellationToken ct = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(code);

        // Retrieve the user's MFA secret via raw SQL to avoid dependency on module entity types.
        string? mfaSecret = null;
        var connection = _dbContext.Database.GetDbConnection();
        await connection.OpenAsync(ct);

        try
        {
            using var cmd = connection.CreateCommand();
            cmd.CommandText = """
                SELECT "MfaSecret" FROM "Users" WHERE "Id" = @userId LIMIT 1
                """;
            var param = cmd.CreateParameter();
            param.ParameterName = "@userId";
            param.Value = userId;
            cmd.Parameters.Add(param);

            var result = await cmd.ExecuteScalarAsync(ct);
            mfaSecret = result as string;
        }
        finally
        {
            await connection.CloseAsync();
        }

        if (mfaSecret is null)
        {
            _logger.LogWarning("MFA validation failed: user {UserId} has no MFA secret configured", userId);
            return false;
        }

        try
        {
            var secretBytes = Base32Encoding.ToBytes(mfaSecret);
            var totp = new Totp(secretBytes);
            var isValid = totp.VerifyTotp(code, out _, new VerificationWindow(previous: VerificationWindow, future: VerificationWindow));

            if (!isValid)
            {
                _logger.LogDebug("MFA code validation failed for user {UserId}", userId);
            }

            return isValid;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error validating MFA code for user {UserId}", userId);
            return false;
        }
    }
}
