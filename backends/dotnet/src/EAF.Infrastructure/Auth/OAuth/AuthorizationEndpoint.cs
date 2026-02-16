using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;

namespace EAF.Infrastructure.Auth.OAuth;

/// <summary>
/// Handles the OAuth 2.0 authorization endpoint (GET /api/v1/oauth/authorize).
/// Validates the authorization request parameters and returns an authorization code
/// via redirect to the client's registered redirect URI.
/// </summary>
public sealed class AuthorizationEndpoint
{
    private readonly OAuthServer _oauthServer;
    private readonly ILogger<AuthorizationEndpoint> _logger;

    public AuthorizationEndpoint(OAuthServer oauthServer, ILogger<AuthorizationEndpoint> logger)
    {
        _oauthServer = oauthServer ?? throw new ArgumentNullException(nameof(oauthServer));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <summary>
    /// Processes an authorization request and returns a redirect result with the authorization code.
    /// </summary>
    public async Task<IResult> HandleAsync(HttpContext httpContext, CancellationToken ct = default)
    {
        var query = httpContext.Request.Query;

        var clientId = query["client_id"].ToString();
        var redirectUri = query["redirect_uri"].ToString();
        var responseType = query["response_type"].ToString();
        var scope = query["scope"].ToString();
        var state = query["state"].ToString();
        var codeChallenge = query["code_challenge"].ToString();
        var codeChallengeMethod = query["code_challenge_method"].ToString();

        // Validate required parameters.
        if (string.IsNullOrWhiteSpace(clientId))
        {
            return Results.BadRequest(new { error = "invalid_request", error_description = "client_id is required." });
        }

        if (string.IsNullOrWhiteSpace(redirectUri))
        {
            return Results.BadRequest(new { error = "invalid_request", error_description = "redirect_uri is required." });
        }

        if (!string.Equals(responseType, "code", StringComparison.Ordinal))
        {
            return Results.BadRequest(new { error = "unsupported_response_type", error_description = "Only 'code' response_type is supported." });
        }

        // Validate the client.
        var client = await _oauthServer.ValidateClientAsync(clientId, ct: ct);
        if (client is null)
        {
            return Results.BadRequest(new { error = "invalid_client", error_description = "Client not found or inactive." });
        }

        // Validate the redirect URI is registered.
        if (!client.RedirectUris.Contains(redirectUri))
        {
            _logger.LogWarning("Redirect URI {RedirectUri} not registered for client {ClientId}", redirectUri, clientId);
            return Results.BadRequest(new { error = "invalid_request", error_description = "Invalid redirect_uri." });
        }

        // Validate requested scopes are allowed.
        var requestedScopes = string.IsNullOrWhiteSpace(scope)
            ? Array.Empty<string>()
            : scope.Split(' ', StringSplitOptions.RemoveEmptyEntries);

        foreach (var s in requestedScopes)
        {
            if (!client.AllowedScopes.Contains(s))
            {
                return BuildRedirectError(redirectUri, "invalid_scope", $"Scope '{s}' is not allowed.", state);
            }
        }

        // Resolve the authenticated user.
        var userIdClaim = httpContext.User.FindFirst(ClaimTypes.NameIdentifier)?.Value
                          ?? httpContext.User.FindFirst("sub")?.Value;

        if (string.IsNullOrWhiteSpace(userIdClaim) || !Guid.TryParse(userIdClaim, out var userId))
        {
            return Results.Unauthorized();
        }

        // Create the authorization code.
        var code = await _oauthServer.CreateAuthorizationCodeAsync(
            clientId,
            userId,
            redirectUri,
            requestedScopes,
            string.IsNullOrWhiteSpace(codeChallenge) ? null : codeChallenge,
            string.IsNullOrWhiteSpace(codeChallengeMethod) ? null : codeChallengeMethod,
            ct);

        // Redirect back to the client with the authorization code.
        var separator = redirectUri.Contains('?') ? '&' : '?';
        var redirectUrl = $"{redirectUri}{separator}code={Uri.EscapeDataString(code)}";

        if (!string.IsNullOrWhiteSpace(state))
        {
            redirectUrl += $"&state={Uri.EscapeDataString(state)}";
        }

        _logger.LogInformation("Authorization code issued for client {ClientId}, user {UserId}", clientId, userId);

        return Results.Redirect(redirectUrl);
    }

    private static IResult BuildRedirectError(string redirectUri, string error, string description, string? state)
    {
        var separator = redirectUri.Contains('?') ? '&' : '?';
        var url = $"{redirectUri}{separator}error={Uri.EscapeDataString(error)}&error_description={Uri.EscapeDataString(description)}";

        if (!string.IsNullOrWhiteSpace(state))
        {
            url += $"&state={Uri.EscapeDataString(state)}";
        }

        return Results.Redirect(url);
    }
}
