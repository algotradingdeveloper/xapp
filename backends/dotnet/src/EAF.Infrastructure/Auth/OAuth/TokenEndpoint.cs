using System.Security.Claims;
using EAF.Core.Auth;
using EAF.Infrastructure.Persistence;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace EAF.Infrastructure.Auth.OAuth;

/// <summary>
/// Handles the OAuth 2.0 token endpoint (POST /api/v1/oauth/token).
/// Supports the following grant types:
/// <list type="bullet">
///   <item><c>authorization_code</c> - with PKCE validation</item>
///   <item><c>client_credentials</c> - for machine-to-machine access</item>
///   <item><c>refresh_token</c> - for token renewal</item>
/// </list>
/// </summary>
public sealed class TokenEndpoint
{
    private readonly OAuthServer _oauthServer;
    private readonly ITokenService _tokenService;
    private readonly EafDbContext _dbContext;
    private readonly ILogger<TokenEndpoint> _logger;

    public TokenEndpoint(
        OAuthServer oauthServer,
        ITokenService tokenService,
        EafDbContext dbContext,
        ILogger<TokenEndpoint> logger)
    {
        _oauthServer = oauthServer ?? throw new ArgumentNullException(nameof(oauthServer));
        _tokenService = tokenService ?? throw new ArgumentNullException(nameof(tokenService));
        _dbContext = dbContext ?? throw new ArgumentNullException(nameof(dbContext));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <summary>
    /// Processes a token request from the form body.
    /// </summary>
    public async Task<IResult> HandleAsync(HttpContext httpContext, CancellationToken ct = default)
    {
        var form = await httpContext.Request.ReadFormAsync(ct);

        var grantType = form["grant_type"].ToString();
        var clientId = form["client_id"].ToString();
        var clientSecret = form["client_secret"].ToString();

        if (string.IsNullOrWhiteSpace(grantType))
        {
            return TokenError("invalid_request", "grant_type is required.");
        }

        if (string.IsNullOrWhiteSpace(clientId))
        {
            return TokenError("invalid_request", "client_id is required.");
        }

        return grantType switch
        {
            "authorization_code" => await HandleAuthorizationCodeAsync(form, clientId, clientSecret, ct),
            "client_credentials" => await HandleClientCredentialsAsync(clientId, clientSecret, form, ct),
            "refresh_token" => await HandleRefreshTokenAsync(form, clientId, clientSecret, ct),
            _ => TokenError("unsupported_grant_type", $"Grant type '{grantType}' is not supported.")
        };
    }

    private async Task<IResult> HandleAuthorizationCodeAsync(
        IFormCollection form,
        string clientId,
        string? clientSecret,
        CancellationToken ct)
    {
        var code = form["code"].ToString();
        var redirectUri = form["redirect_uri"].ToString();
        var codeVerifier = form["code_verifier"].ToString();

        if (string.IsNullOrWhiteSpace(code))
        {
            return TokenError("invalid_request", "code is required.");
        }

        if (string.IsNullOrWhiteSpace(redirectUri))
        {
            return TokenError("invalid_request", "redirect_uri is required.");
        }

        // Validate the client.
        var client = await _oauthServer.ValidateClientAsync(clientId, clientSecret, ct);
        if (client is null)
        {
            return TokenError("invalid_client", "Client authentication failed.");
        }

        if (!client.AllowedGrantTypes.Contains("authorization_code"))
        {
            return TokenError("unauthorized_client", "Client is not authorized for authorization_code grant.");
        }

        // Exchange the authorization code.
        var authCode = await _oauthServer.ExchangeAuthorizationCodeAsync(
            code,
            clientId,
            redirectUri,
            string.IsNullOrWhiteSpace(codeVerifier) ? null : codeVerifier,
            ct);

        if (authCode is null)
        {
            return TokenError("invalid_grant", "Authorization code is invalid, expired, or already used.");
        }

        // Build claims for the user.
        var claims = await BuildUserClaimsAsync(authCode.UserId, authCode.Scopes, ct);
        if (claims is null)
        {
            return TokenError("invalid_grant", "User not found.");
        }

        var accessToken = await _tokenService.GenerateAccessTokenAsync(claims, ct);
        var refreshToken = await _tokenService.GenerateRefreshTokenAsync(authCode.UserId, ct);

        _logger.LogInformation("Token issued via authorization_code for user {UserId}, client {ClientId}", authCode.UserId, clientId);

        return Results.Ok(new
        {
            access_token = accessToken,
            token_type = "Bearer",
            expires_in = 900, // 15 minutes
            refresh_token = refreshToken,
            scope = string.Join(' ', authCode.Scopes)
        });
    }

    private async Task<IResult> HandleClientCredentialsAsync(
        string clientId,
        string? clientSecret,
        IFormCollection form,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(clientSecret))
        {
            return TokenError("invalid_client", "client_secret is required for client_credentials grant.");
        }

        var client = await _oauthServer.ValidateClientAsync(clientId, clientSecret, ct);
        if (client is null)
        {
            return TokenError("invalid_client", "Client authentication failed.");
        }

        if (!client.AllowedGrantTypes.Contains("client_credentials"))
        {
            return TokenError("unauthorized_client", "Client is not authorized for client_credentials grant.");
        }

        var requestedScope = form["scope"].ToString();
        var scopes = string.IsNullOrWhiteSpace(requestedScope)
            ? client.AllowedScopes
            : requestedScope.Split(' ', StringSplitOptions.RemoveEmptyEntries).ToList();

        // Validate requested scopes.
        foreach (var scope in scopes)
        {
            if (!client.AllowedScopes.Contains(scope))
            {
                return TokenError("invalid_scope", $"Scope '{scope}' is not allowed.");
            }
        }

        var claims = new List<Claim>
        {
            new("sub", client.ClientId),
            new("client_id", client.ClientId),
            new("grant_type", "client_credentials")
        };

        foreach (var scope in scopes)
        {
            claims.Add(new Claim("scope", scope));
        }

        var accessToken = await _tokenService.GenerateAccessTokenAsync(claims, ct);

        _logger.LogInformation("Token issued via client_credentials for client {ClientId}", clientId);

        return Results.Ok(new
        {
            access_token = accessToken,
            token_type = "Bearer",
            expires_in = 900,
            scope = string.Join(' ', scopes)
        });
    }

    private async Task<IResult> HandleRefreshTokenAsync(
        IFormCollection form,
        string clientId,
        string? clientSecret,
        CancellationToken ct)
    {
        var refreshTokenValue = form["refresh_token"].ToString();

        if (string.IsNullOrWhiteSpace(refreshTokenValue))
        {
            return TokenError("invalid_request", "refresh_token is required.");
        }

        // Validate the client.
        var client = await _oauthServer.ValidateClientAsync(clientId, clientSecret, ct);
        if (client is null)
        {
            return TokenError("invalid_client", "Client authentication failed.");
        }

        // Validate and revoke the old refresh token.
        var userId = await _tokenService.ValidateRefreshTokenAsync(refreshTokenValue, ct);
        if (userId is null)
        {
            return TokenError("invalid_grant", "Refresh token is invalid or expired.");
        }

        await _tokenService.RevokeRefreshTokenAsync(refreshTokenValue, ct);

        // Issue new tokens.
        var claims = await BuildUserClaimsAsync(userId.Value, client.AllowedScopes, ct);
        if (claims is null)
        {
            return TokenError("invalid_grant", "User not found.");
        }

        var accessToken = await _tokenService.GenerateAccessTokenAsync(claims, ct);
        var newRefreshToken = await _tokenService.GenerateRefreshTokenAsync(userId.Value, ct);

        _logger.LogInformation("Token refreshed for user {UserId}, client {ClientId}", userId.Value, clientId);

        return Results.Ok(new
        {
            access_token = accessToken,
            token_type = "Bearer",
            expires_in = 900,
            refresh_token = newRefreshToken,
            scope = string.Join(' ', client.AllowedScopes)
        });
    }

    private async Task<List<Claim>?> BuildUserClaimsAsync(
        Guid userId,
        IEnumerable<string> scopes,
        CancellationToken ct)
    {
        // Query user data via raw SQL to avoid dependency on module entity types.
        var connection = _dbContext.Database.GetDbConnection();
        await connection.OpenAsync(ct);

        string? email = null;
        Guid? orgId = null;
        string? username = null;

        try
        {
            using (var cmd = connection.CreateCommand())
            {
                cmd.CommandText = """
                    SELECT "Email", "OrganizationId", "Username"
                    FROM "Users"
                    WHERE "Id" = @userId
                    LIMIT 1
                    """;
                var param = cmd.CreateParameter();
                param.ParameterName = "@userId";
                param.Value = userId;
                cmd.Parameters.Add(param);

                using var reader = await cmd.ExecuteReaderAsync(ct);
                if (await reader.ReadAsync(ct))
                {
                    email = reader.GetString(0);
                    orgId = reader.GetGuid(1);
                    username = reader.GetString(2);
                }
            }
        }
        finally
        {
            await connection.CloseAsync();
        }

        if (email is null)
        {
            return null;
        }

        var claims = new List<Claim>
        {
            new("sub", userId.ToString()),
            new("email", email),
            new("org_id", orgId!.Value.ToString()),
            new("username", username!)
        };

        // Load role names and permission names.
        await connection.OpenAsync(ct);

        try
        {
            // Load role names for the user.
            using (var cmd = connection.CreateCommand())
            {
                cmd.CommandText = """
                    SELECT r."Name"
                    FROM "UserRoles" ur
                    INNER JOIN "Roles" r ON ur."RoleId" = r."Id"
                    WHERE ur."UserId" = @userId
                    """;
                var param = cmd.CreateParameter();
                param.ParameterName = "@userId";
                param.Value = userId;
                cmd.Parameters.Add(param);

                using var reader = await cmd.ExecuteReaderAsync(ct);
                while (await reader.ReadAsync(ct))
                {
                    claims.Add(new Claim("role", reader.GetString(0)));
                }
            }

            // Load permission names for the user's roles.
            using (var cmd = connection.CreateCommand())
            {
                cmd.CommandText = """
                    SELECT DISTINCT p."Name"
                    FROM "UserRoles" ur
                    INNER JOIN "RolePermissions" rp ON ur."RoleId" = rp."RoleId"
                    INNER JOIN "Permissions" p ON rp."PermissionId" = p."Id"
                    WHERE ur."UserId" = @userId
                    """;
                var param = cmd.CreateParameter();
                param.ParameterName = "@userId";
                param.Value = userId;
                cmd.Parameters.Add(param);

                using var reader = await cmd.ExecuteReaderAsync(ct);
                while (await reader.ReadAsync(ct))
                {
                    claims.Add(new Claim("permission", reader.GetString(0)));
                }
            }
        }
        finally
        {
            await connection.CloseAsync();
        }

        foreach (var scope in scopes)
        {
            claims.Add(new Claim("scope", scope));
        }

        return claims;
    }

    private static IResult TokenError(string error, string description)
    {
        return Results.Json(
            new { error, error_description = description },
            statusCode: error == "invalid_client" ? 401 : 400);
    }
}
