using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EAF.Shared.DTOs;
using EAF.Shared.Requests;
using EAF.Shared.Responses;

namespace EAF.ApiClient;

/// <summary>
/// Typed HTTP client for the EAF API. Provides strongly-typed methods for every
/// endpoint defined in the OpenAPI specification.
/// </summary>
public sealed class EafApiClient : IDisposable
{
    private readonly HttpClient _http;
    private readonly ApiClientOptions _options;
    private readonly SemaphoreSlim _refreshLock = new(1, 1);

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true
    };

    private string? _accessToken;
    private string? _refreshToken;

    public EafApiClient(HttpClient http, ApiClientOptions options)
    {
        _http = http;
        _options = options;

        _http.BaseAddress ??= new Uri(options.BaseUrl.TrimEnd('/') + "/");
        _http.Timeout = options.Timeout;
    }

    // ──────────────────────────────────────────────
    // Token Management
    // ──────────────────────────────────────────────

    /// <summary>
    /// Sets the authentication tokens used for subsequent requests.
    /// </summary>
    public void SetTokens(string accessToken, string refreshToken)
    {
        _accessToken = accessToken;
        _refreshToken = refreshToken;
    }

    /// <summary>
    /// Clears the stored authentication tokens.
    /// </summary>
    public void ClearTokens()
    {
        _accessToken = null;
        _refreshToken = null;
    }

    /// <summary>
    /// Gets the current access token, or null if not authenticated.
    /// </summary>
    public string? AccessToken => _accessToken;

    /// <summary>
    /// Gets the current refresh token, or null if not authenticated.
    /// </summary>
    public string? RefreshToken => _refreshToken;

    // ──────────────────────────────────────────────
    // Auth
    // ──────────────────────────────────────────────

    /// <summary>
    /// Registers a new user account, optionally creating an organization.
    /// </summary>
    public async Task<TokenResponse> RegisterAsync(RegisterRequest request, CancellationToken ct = default)
    {
        var response = await PostAsync<TokenResponse>("api/v1/auth/register", request, ct);
        StoreTokens(response);
        return response;
    }

    /// <summary>
    /// Authenticates a user with email and password.
    /// </summary>
    public async Task<TokenResponse> LoginAsync(LoginRequest request, CancellationToken ct = default)
    {
        var response = await PostAsync<TokenResponse>("api/v1/auth/login", request, ct);
        if (!response.MfaRequired)
        {
            StoreTokens(response);
        }
        return response;
    }

    /// <summary>
    /// Logs out the current user by revoking the refresh token.
    /// </summary>
    public async Task LogoutAsync(CancellationToken ct = default)
    {
        var request = new RefreshTokenRequest { RefreshToken = _refreshToken ?? string.Empty };
        await PostAsync("api/v1/auth/logout", request, ct);
        ClearTokens();
    }

    /// <summary>
    /// Refreshes the access token using the current refresh token.
    /// </summary>
    public async Task<TokenResponse> RefreshTokenAsync(CancellationToken ct = default)
    {
        var request = new RefreshTokenRequest { RefreshToken = _refreshToken ?? string.Empty };
        var response = await PostAsync<TokenResponse>("api/v1/auth/refresh", request, ct);
        StoreTokens(response);
        return response;
    }

    /// <summary>
    /// Initiates MFA setup for the authenticated user, returning the secret and QR code URI.
    /// </summary>
    public Task<MfaSetupResponse> SetupMfaAsync(CancellationToken ct = default)
        => PostAsync<MfaSetupResponse>("api/v1/auth/mfa/setup", ct);

    /// <summary>
    /// Verifies an MFA code to complete the login flow.
    /// </summary>
    public async Task<TokenResponse> VerifyMfaAsync(MfaVerifyRequest request, CancellationToken ct = default)
    {
        var response = await PostAsync<TokenResponse>("api/v1/auth/mfa/verify", request, ct);
        StoreTokens(response);
        return response;
    }

    /// <summary>
    /// Disables MFA for the authenticated user after verifying a code.
    /// </summary>
    public Task DisableMfaAsync(MfaVerifyRequest request, CancellationToken ct = default)
        => PostAsync("api/v1/auth/mfa/disable", request, ct);

    /// <summary>
    /// Gets the profile of the currently authenticated user.
    /// </summary>
    public Task<UserDto> GetMeAsync(CancellationToken ct = default)
        => GetAsync<UserDto>("api/v1/auth/me", ct);

    /// <summary>
    /// Updates the profile of the currently authenticated user.
    /// </summary>
    public Task<UserDto> UpdateMeAsync(UpdateUserRequest request, CancellationToken ct = default)
        => PutAsync<UserDto>("api/v1/auth/me", request, ct);

    /// <summary>
    /// Changes the password of the currently authenticated user.
    /// </summary>
    public Task ChangePasswordAsync(ChangePasswordRequest request, CancellationToken ct = default)
        => PostAsync("api/v1/auth/change-password", request, ct);

    /// <summary>
    /// Initiates the password reset flow by sending a reset link to the specified email.
    /// </summary>
    public Task ForgotPasswordAsync(ForgotPasswordRequest request, CancellationToken ct = default)
        => PostAsync("api/v1/auth/forgot-password", request, ct);

    /// <summary>
    /// Resets a user's password using a valid reset token.
    /// </summary>
    public Task ResetPasswordAsync(ResetPasswordRequest request, CancellationToken ct = default)
        => PostAsync("api/v1/auth/reset-password", request, ct);

    // ──────────────────────────────────────────────
    // Organizations
    // ──────────────────────────────────────────────

    /// <summary>
    /// Lists organizations with pagination.
    /// </summary>
    public Task<PagedResponse<OrganizationDto>> ListOrganizationsAsync(
        int page = 1, int pageSize = 20, string? search = null,
        string? sortBy = null, string? sortDirection = null, CancellationToken ct = default)
        => GetAsync<PagedResponse<OrganizationDto>>(
            BuildQuery("api/v1/organizations", page, pageSize, search, sortBy, sortDirection), ct);

    /// <summary>
    /// Gets an organization by its unique identifier.
    /// </summary>
    public Task<OrganizationDto> GetOrganizationAsync(Guid id, CancellationToken ct = default)
        => GetAsync<OrganizationDto>($"api/v1/organizations/{id}", ct);

    /// <summary>
    /// Gets an organization by its URL-friendly slug.
    /// </summary>
    public Task<OrganizationDto> GetOrganizationBySlugAsync(string slug, CancellationToken ct = default)
        => GetAsync<OrganizationDto>($"api/v1/organizations/by-slug/{Uri.EscapeDataString(slug)}", ct);

    /// <summary>
    /// Creates a new organization.
    /// </summary>
    public Task<OrganizationDto> CreateOrganizationAsync(CreateOrganizationRequest request, CancellationToken ct = default)
        => PostAsync<OrganizationDto>("api/v1/organizations", request, ct);

    /// <summary>
    /// Fully updates an existing organization.
    /// </summary>
    public Task<OrganizationDto> UpdateOrganizationAsync(Guid id, UpdateOrganizationRequest request, CancellationToken ct = default)
        => PutAsync<OrganizationDto>($"api/v1/organizations/{id}", request, ct);

    /// <summary>
    /// Partially updates an existing organization.
    /// </summary>
    public Task<OrganizationDto> PatchOrganizationAsync(Guid id, UpdateOrganizationRequest request, CancellationToken ct = default)
        => PatchAsync<OrganizationDto>($"api/v1/organizations/{id}", request, ct);

    /// <summary>
    /// Deletes an organization by its unique identifier.
    /// </summary>
    public Task DeleteOrganizationAsync(Guid id, CancellationToken ct = default)
        => DeleteAsync($"api/v1/organizations/{id}", ct);

    // ──────────────────────────────────────────────
    // Users
    // ──────────────────────────────────────────────

    /// <summary>
    /// Lists users within an organization with pagination.
    /// </summary>
    public Task<PagedResponse<UserDto>> ListUsersAsync(
        Guid organizationId, int page = 1, int pageSize = 20, string? search = null,
        string? sortBy = null, string? sortDirection = null, CancellationToken ct = default)
        => GetAsync<PagedResponse<UserDto>>(
            BuildQuery("api/v1/users", page, pageSize, search, sortBy, sortDirection, $"organizationId={organizationId}"), ct);

    /// <summary>
    /// Gets a user by their unique identifier.
    /// </summary>
    public Task<UserDto> GetUserAsync(Guid id, CancellationToken ct = default)
        => GetAsync<UserDto>($"api/v1/users/{id}", ct);

    /// <summary>
    /// Creates a new user within an organization.
    /// </summary>
    public Task<UserDto> CreateUserAsync(Guid organizationId, CreateUserRequest request, CancellationToken ct = default)
        => PostAsync<UserDto>($"api/v1/users?organizationId={organizationId}", request, ct);

    /// <summary>
    /// Updates an existing user's profile information.
    /// </summary>
    public Task<UserDto> UpdateUserAsync(Guid id, UpdateUserRequest request, CancellationToken ct = default)
        => PutAsync<UserDto>($"api/v1/users/{id}", request, ct);

    /// <summary>
    /// Deletes a user by their unique identifier.
    /// </summary>
    public Task DeleteUserAsync(Guid id, CancellationToken ct = default)
        => DeleteAsync($"api/v1/users/{id}", ct);

    /// <summary>
    /// Activates a deactivated user account.
    /// </summary>
    public Task<UserDto> ActivateUserAsync(Guid id, CancellationToken ct = default)
        => PostAsync<UserDto>($"api/v1/users/{id}/activate", ct);

    /// <summary>
    /// Deactivates an active user account.
    /// </summary>
    public Task<UserDto> DeactivateUserAsync(Guid id, CancellationToken ct = default)
        => PostAsync<UserDto>($"api/v1/users/{id}/deactivate", ct);

    /// <summary>
    /// Gets the roles assigned to a user.
    /// </summary>
    public Task<IReadOnlyList<RoleDto>> GetUserRolesAsync(Guid userId, CancellationToken ct = default)
        => GetAsync<IReadOnlyList<RoleDto>>($"api/v1/users/{userId}/roles", ct);

    /// <summary>
    /// Assigns a role to a user.
    /// </summary>
    public Task AssignUserRoleAsync(Guid userId, AssignRoleRequest request, CancellationToken ct = default)
        => PostAsync($"api/v1/users/{userId}/roles", request, ct);

    /// <summary>
    /// Removes a role from a user.
    /// </summary>
    public Task RemoveUserRoleAsync(Guid userId, Guid roleId, CancellationToken ct = default)
        => DeleteAsync($"api/v1/users/{userId}/roles/{roleId}", ct);

    /// <summary>
    /// Gets the devices associated with a user.
    /// </summary>
    public Task<IReadOnlyList<DeviceDto>> GetUserDevicesAsync(Guid userId, CancellationToken ct = default)
        => GetAsync<IReadOnlyList<DeviceDto>>($"api/v1/users/{userId}/devices", ct);

    /// <summary>
    /// Gets the API keys owned by a user.
    /// </summary>
    public Task<IReadOnlyList<ApiKeyDto>> GetUserApiKeysAsync(Guid userId, CancellationToken ct = default)
        => GetAsync<IReadOnlyList<ApiKeyDto>>($"api/v1/users/{userId}/api-keys", ct);

    // ──────────────────────────────────────────────
    // Teams
    // ──────────────────────────────────────────────

    /// <summary>
    /// Lists teams with pagination.
    /// </summary>
    public Task<PagedResponse<TeamDto>> ListTeamsAsync(
        int page = 1, int pageSize = 20, string? search = null,
        string? sortBy = null, string? sortDirection = null, CancellationToken ct = default)
        => GetAsync<PagedResponse<TeamDto>>(
            BuildQuery("api/v1/teams", page, pageSize, search, sortBy, sortDirection), ct);

    /// <summary>
    /// Gets a team by its unique identifier.
    /// </summary>
    public Task<TeamDto> GetTeamAsync(Guid id, CancellationToken ct = default)
        => GetAsync<TeamDto>($"api/v1/teams/{id}", ct);

    /// <summary>
    /// Creates a new team within the current organization.
    /// </summary>
    public Task<TeamDto> CreateTeamAsync(CreateTeamRequest request, CancellationToken ct = default)
        => PostAsync<TeamDto>("api/v1/teams", request, ct);

    /// <summary>
    /// Updates an existing team's details.
    /// </summary>
    public Task<TeamDto> UpdateTeamAsync(Guid id, UpdateTeamRequest request, CancellationToken ct = default)
        => PutAsync<TeamDto>($"api/v1/teams/{id}", request, ct);

    /// <summary>
    /// Deletes a team by its unique identifier.
    /// </summary>
    public Task DeleteTeamAsync(Guid id, CancellationToken ct = default)
        => DeleteAsync($"api/v1/teams/{id}", ct);

    /// <summary>
    /// Lists the members of a team.
    /// </summary>
    public Task<IReadOnlyList<TeamMemberDto>> ListTeamMembersAsync(Guid teamId, CancellationToken ct = default)
        => GetAsync<IReadOnlyList<TeamMemberDto>>($"api/v1/teams/{teamId}/members", ct);

    /// <summary>
    /// Adds a user as a member of a team.
    /// </summary>
    public Task<TeamMemberDto> AddTeamMemberAsync(Guid teamId, AddTeamMemberRequest request, CancellationToken ct = default)
        => PostAsync<TeamMemberDto>($"api/v1/teams/{teamId}/members", request, ct);

    /// <summary>
    /// Removes a user from a team.
    /// </summary>
    public Task RemoveTeamMemberAsync(Guid teamId, Guid userId, CancellationToken ct = default)
        => DeleteAsync($"api/v1/teams/{teamId}/members/{userId}", ct);

    // ──────────────────────────────────────────────
    // Devices
    // ──────────────────────────────────────────────

    /// <summary>
    /// Lists devices with pagination.
    /// </summary>
    public Task<PagedResponse<DeviceDto>> ListDevicesAsync(
        int page = 1, int pageSize = 20, string? search = null,
        string? sortBy = null, string? sortDirection = null, CancellationToken ct = default)
        => GetAsync<PagedResponse<DeviceDto>>(
            BuildQuery("api/v1/devices", page, pageSize, search, sortBy, sortDirection), ct);

    /// <summary>
    /// Gets a device by its unique identifier.
    /// </summary>
    public Task<DeviceDto> GetDeviceAsync(Guid id, CancellationToken ct = default)
        => GetAsync<DeviceDto>($"api/v1/devices/{id}", ct);

    /// <summary>
    /// Registers a new device.
    /// </summary>
    public Task<DeviceDto> CreateDeviceAsync(CreateDeviceRequest request, CancellationToken ct = default)
        => PostAsync<DeviceDto>("api/v1/devices", request, ct);

    /// <summary>
    /// Updates an existing device's information.
    /// </summary>
    public Task<DeviceDto> UpdateDeviceAsync(Guid id, UpdateDeviceRequest request, CancellationToken ct = default)
        => PutAsync<DeviceDto>($"api/v1/devices/{id}", request, ct);

    /// <summary>
    /// Deletes a device by its unique identifier.
    /// </summary>
    public Task DeleteDeviceAsync(Guid id, CancellationToken ct = default)
        => DeleteAsync($"api/v1/devices/{id}", ct);

    /// <summary>
    /// Marks a device as trusted.
    /// </summary>
    public Task<DeviceDto> TrustDeviceAsync(Guid id, CancellationToken ct = default)
        => PostAsync<DeviceDto>($"api/v1/devices/{id}/trust", ct);

    /// <summary>
    /// Revokes trust from a device.
    /// </summary>
    public Task<DeviceDto> RevokeDeviceAsync(Guid id, CancellationToken ct = default)
        => PostAsync<DeviceDto>($"api/v1/devices/{id}/revoke", ct);

    // ──────────────────────────────────────────────
    // Roles
    // ──────────────────────────────────────────────

    /// <summary>
    /// Lists roles with pagination.
    /// </summary>
    public Task<PagedResponse<RoleDto>> ListRolesAsync(
        int page = 1, int pageSize = 20, string? search = null,
        string? sortBy = null, string? sortDirection = null, CancellationToken ct = default)
        => GetAsync<PagedResponse<RoleDto>>(
            BuildQuery("api/v1/roles", page, pageSize, search, sortBy, sortDirection), ct);

    /// <summary>
    /// Gets a role by its unique identifier.
    /// </summary>
    public Task<RoleDto> GetRoleAsync(Guid id, CancellationToken ct = default)
        => GetAsync<RoleDto>($"api/v1/roles/{id}", ct);

    /// <summary>
    /// Creates a new custom role.
    /// </summary>
    public Task<RoleDto> CreateRoleAsync(CreateRoleRequest request, CancellationToken ct = default)
        => PostAsync<RoleDto>("api/v1/roles", request, ct);

    /// <summary>
    /// Updates an existing role's details.
    /// </summary>
    public Task<RoleDto> UpdateRoleAsync(Guid id, UpdateRoleRequest request, CancellationToken ct = default)
        => PutAsync<RoleDto>($"api/v1/roles/{id}", request, ct);

    /// <summary>
    /// Deletes a role by its unique identifier.
    /// </summary>
    public Task DeleteRoleAsync(Guid id, CancellationToken ct = default)
        => DeleteAsync($"api/v1/roles/{id}", ct);

    /// <summary>
    /// Gets the permissions assigned to a role.
    /// </summary>
    public Task<IReadOnlyList<PermissionDto>> GetRolePermissionsAsync(Guid roleId, CancellationToken ct = default)
        => GetAsync<IReadOnlyList<PermissionDto>>($"api/v1/roles/{roleId}/permissions", ct);

    /// <summary>
    /// Assigns a permission to a role.
    /// </summary>
    public Task AssignRolePermissionAsync(Guid roleId, AssignPermissionRequest request, CancellationToken ct = default)
        => PostAsync($"api/v1/roles/{roleId}/permissions", request, ct);

    /// <summary>
    /// Removes a permission from a role.
    /// </summary>
    public Task RemoveRolePermissionAsync(Guid roleId, Guid permissionId, CancellationToken ct = default)
        => DeleteAsync($"api/v1/roles/{roleId}/permissions/{permissionId}", ct);

    // ──────────────────────────────────────────────
    // API Keys
    // ──────────────────────────────────────────────

    /// <summary>
    /// Lists API keys with pagination.
    /// </summary>
    public Task<PagedResponse<ApiKeyDto>> ListApiKeysAsync(
        int page = 1, int pageSize = 20, string? search = null,
        string? sortBy = null, string? sortDirection = null, CancellationToken ct = default)
        => GetAsync<PagedResponse<ApiKeyDto>>(
            BuildQuery("api/v1/api-keys", page, pageSize, search, sortBy, sortDirection), ct);

    /// <summary>
    /// Gets an API key by its unique identifier.
    /// </summary>
    public Task<ApiKeyDto> GetApiKeyAsync(Guid id, CancellationToken ct = default)
        => GetAsync<ApiKeyDto>($"api/v1/api-keys/{id}", ct);

    /// <summary>
    /// Creates a new API key. The full key value is only returned in this response.
    /// </summary>
    public Task<CreateApiKeyResponse> CreateApiKeyAsync(CreateApiKeyRequest request, CancellationToken ct = default)
        => PostAsync<CreateApiKeyResponse>("api/v1/api-keys", request, ct);

    /// <summary>
    /// Deletes an API key by its unique identifier.
    /// </summary>
    public Task DeleteApiKeyAsync(Guid id, CancellationToken ct = default)
        => DeleteAsync($"api/v1/api-keys/{id}", ct);

    /// <summary>
    /// Revokes an API key, preventing further use.
    /// </summary>
    public Task RevokeApiKeyAsync(Guid id, CancellationToken ct = default)
        => PostAsync($"api/v1/api-keys/{id}/revoke", ct);

    /// <summary>
    /// Regenerates an API key, issuing a new key value and invalidating the old one.
    /// </summary>
    public Task<CreateApiKeyResponse> RegenerateApiKeyAsync(Guid id, CancellationToken ct = default)
        => PostAsync<CreateApiKeyResponse>($"api/v1/api-keys/{id}/regenerate", ct);

    // ──────────────────────────────────────────────
    // Permissions
    // ──────────────────────────────────────────────

    /// <summary>
    /// Lists all available permissions in the system.
    /// </summary>
    public Task<IReadOnlyList<PermissionDto>> ListPermissionsAsync(CancellationToken ct = default)
        => GetAsync<IReadOnlyList<PermissionDto>>("api/v1/permissions", ct);

    // ──────────────────────────────────────────────
    // Private Helpers
    // ──────────────────────────────────────────────

    private async Task<T> SendAsync<T>(HttpRequestMessage request, CancellationToken ct)
    {
        ApplyAuth(request);

        var response = await _http.SendAsync(request, ct);

        if (response.StatusCode == HttpStatusCode.Unauthorized && _options.AutoRefreshToken && _refreshToken is not null)
        {
            var refreshed = await TryRefreshAsync(ct);
            if (refreshed)
            {
                // Clone the request since it was already sent
                var retry = await CloneRequestAsync(request);
                ApplyAuth(retry);
                response = await _http.SendAsync(retry, ct);
            }
        }

        await EnsureSuccessAsync(response, ct);
        var result = await response.Content.ReadFromJsonAsync<T>(JsonOptions, ct);
        return result ?? throw new EafApiException("Response body deserialized to null.", (int)response.StatusCode);
    }

    private async Task SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        ApplyAuth(request);

        var response = await _http.SendAsync(request, ct);

        if (response.StatusCode == HttpStatusCode.Unauthorized && _options.AutoRefreshToken && _refreshToken is not null)
        {
            var refreshed = await TryRefreshAsync(ct);
            if (refreshed)
            {
                var retry = await CloneRequestAsync(request);
                ApplyAuth(retry);
                response = await _http.SendAsync(retry, ct);
            }
        }

        await EnsureSuccessAsync(response, ct);
    }

    private async Task<T> GetAsync<T>(string path, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, path);
        return await SendAsync<T>(request, ct);
    }

    private async Task<T> PostAsync<T>(string path, object body, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, path)
        {
            Content = JsonContent.Create(body, options: JsonOptions)
        };
        return await SendAsync<T>(request, ct);
    }

    private async Task<T> PostAsync<T>(string path, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, path);
        return await SendAsync<T>(request, ct);
    }

    private async Task PostAsync(string path, object body, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, path)
        {
            Content = JsonContent.Create(body, options: JsonOptions)
        };
        await SendAsync(request, ct);
    }

    private async Task PostAsync(string path, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, path);
        await SendAsync(request, ct);
    }

    private async Task<T> PutAsync<T>(string path, object body, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Put, path)
        {
            Content = JsonContent.Create(body, options: JsonOptions)
        };
        return await SendAsync<T>(request, ct);
    }

    private async Task<T> PatchAsync<T>(string path, object body, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Patch, path)
        {
            Content = JsonContent.Create(body, options: JsonOptions)
        };
        return await SendAsync<T>(request, ct);
    }

    private async Task DeleteAsync(string path, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Delete, path);
        await SendAsync(request, ct);
    }

    private void ApplyAuth(HttpRequestMessage request)
    {
        if (_accessToken is not null)
        {
            request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", _accessToken);
        }
    }

    private async Task<bool> TryRefreshAsync(CancellationToken ct)
    {
        await _refreshLock.WaitAsync(ct);
        try
        {
            if (_refreshToken is null)
                return false;

            var refreshRequest = new RefreshTokenRequest { RefreshToken = _refreshToken };
            using var request = new HttpRequestMessage(HttpMethod.Post, "api/v1/auth/refresh")
            {
                Content = JsonContent.Create(refreshRequest, options: JsonOptions)
            };

            var response = await _http.SendAsync(request, ct);

            if (!response.IsSuccessStatusCode)
            {
                ClearTokens();
                return false;
            }

            var tokenResponse = await response.Content.ReadFromJsonAsync<TokenResponse>(JsonOptions, ct);
            if (tokenResponse is null)
            {
                ClearTokens();
                return false;
            }

            StoreTokens(tokenResponse);
            return true;
        }
        finally
        {
            _refreshLock.Release();
        }
    }

    private void StoreTokens(TokenResponse response)
    {
        _accessToken = response.AccessToken;
        _refreshToken = response.RefreshToken;
    }

    private static async Task EnsureSuccessAsync(HttpResponseMessage response, CancellationToken ct)
    {
        if (response.IsSuccessStatusCode)
            return;

        ErrorResponse? error = null;
        try
        {
            error = await response.Content.ReadFromJsonAsync<ErrorResponse>(JsonOptions, ct);
        }
        catch (JsonException)
        {
            // Response body is not a valid ErrorResponse; fall through to generic exception.
        }

        throw new EafApiException(
            error?.Message ?? $"HTTP {(int)response.StatusCode} {response.ReasonPhrase}",
            (int)response.StatusCode,
            error);
    }

    private static async Task<HttpRequestMessage> CloneRequestAsync(HttpRequestMessage original)
    {
        var clone = new HttpRequestMessage(original.Method, original.RequestUri);

        if (original.Content is not null)
        {
            var content = await original.Content.ReadAsByteArrayAsync();
            clone.Content = new ByteArrayContent(content);

            if (original.Content.Headers.ContentType is not null)
            {
                clone.Content.Headers.ContentType = original.Content.Headers.ContentType;
            }
        }

        foreach (var header in original.Headers)
        {
            clone.Headers.TryAddWithoutValidation(header.Key, header.Value);
        }

        return clone;
    }

    private static string BuildQuery(
        string basePath, int page, int pageSize, string? search,
        string? sortBy, string? sortDirection, string? extraParams = null)
    {
        var parts = new List<string>(6)
        {
            $"page={page}",
            $"pageSize={pageSize}"
        };

        if (!string.IsNullOrEmpty(search))
            parts.Add($"search={Uri.EscapeDataString(search)}");

        if (!string.IsNullOrEmpty(sortBy))
            parts.Add($"sortBy={Uri.EscapeDataString(sortBy)}");

        if (!string.IsNullOrEmpty(sortDirection))
            parts.Add($"sortDirection={Uri.EscapeDataString(sortDirection)}");

        if (!string.IsNullOrEmpty(extraParams))
            parts.Add(extraParams);

        return $"{basePath}?{string.Join("&", parts)}";
    }

    /// <summary>
    /// Releases the resources used by the <see cref="EafApiClient"/>.
    /// </summary>
    public void Dispose()
    {
        _refreshLock.Dispose();
    }
}
