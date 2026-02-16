using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Options;

namespace EAF.Infrastructure.Auth.OAuth;

/// <summary>
/// Serves the JSON Web Key Set (JWKS) at <c>/.well-known/jwks.json</c>.
/// Exposes the public key used to verify JWT signatures, allowing resource servers
/// and clients to validate tokens without sharing the signing secret.
/// </summary>
public sealed class JwksEndpoint
{
    private readonly JwtOptions _options;

    public JwksEndpoint(IOptions<JwtOptions> options)
    {
        ArgumentNullException.ThrowIfNull(options?.Value);
        _options = options.Value;
    }

    /// <summary>
    /// Returns the JWKS document containing the signing key metadata.
    /// For HMAC-SHA256, this exposes the key type and algorithm (but not the secret itself).
    /// In a production RSA/EC setup, this would expose the public key components.
    /// </summary>
    public Task<IResult> HandleAsync(CancellationToken ct = default)
    {
        // For symmetric keys (HS256), we expose only metadata since the key itself must remain secret.
        // The JWKS is primarily useful when using asymmetric algorithms (RS256, ES256).
        // This implementation provides the structure that clients expect.
        var keyId = ComputeKeyId(_options.Secret);

        var jwks = new
        {
            keys = new[]
            {
                new
                {
                    kty = "oct",
                    use = "sig",
                    kid = keyId,
                    alg = "HS256"
                }
            }
        };

        return Task.FromResult(Results.Json(jwks, contentType: "application/json"));
    }

    /// <summary>
    /// Computes a stable key ID from the secret for key rotation identification.
    /// </summary>
    private static string ComputeKeyId(string secret)
    {
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(secret));
        return Convert.ToBase64String(hash[..8])
            .TrimEnd('=')
            .Replace('+', '-')
            .Replace('/', '_');
    }
}
