using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Options;

namespace EAF.Infrastructure.Auth.OAuth;

/// <summary>
/// Serves the OpenID Connect discovery document at <c>/.well-known/openid-configuration</c>.
/// Provides clients with the issuer, endpoint URLs, supported grant types, scopes, and claims.
/// </summary>
public sealed class OidcDiscoveryEndpoint
{
    private readonly JwtOptions _options;

    public OidcDiscoveryEndpoint(IOptions<JwtOptions> options)
    {
        ArgumentNullException.ThrowIfNull(options?.Value);
        _options = options.Value;
    }

    /// <summary>
    /// Returns the OIDC discovery document.
    /// </summary>
    public Task<IResult> HandleAsync(HttpContext httpContext, CancellationToken ct = default)
    {
        var baseUrl = $"{httpContext.Request.Scheme}://{httpContext.Request.Host}";

        var discovery = new
        {
            issuer = _options.Issuer,
            authorization_endpoint = $"{baseUrl}/api/v1/oauth/authorize",
            token_endpoint = $"{baseUrl}/api/v1/oauth/token",
            jwks_uri = $"{baseUrl}/.well-known/jwks.json",
            userinfo_endpoint = $"{baseUrl}/api/v1/oauth/userinfo",
            response_types_supported = new[] { "code" },
            grant_types_supported = new[] { "authorization_code", "client_credentials", "refresh_token" },
            subject_types_supported = new[] { "public" },
            id_token_signing_alg_values_supported = new[] { "HS256" },
            scopes_supported = new[] { "openid", "profile", "email", "offline_access" },
            claims_supported = new[]
            {
                "sub", "iss", "aud", "exp", "iat", "nbf",
                "email", "org_id", "username", "role", "permission", "scope"
            },
            token_endpoint_auth_methods_supported = new[] { "client_secret_post", "client_secret_basic" },
            code_challenge_methods_supported = new[] { "S256", "plain" }
        };

        return Task.FromResult(Results.Json(discovery, contentType: "application/json"));
    }
}
