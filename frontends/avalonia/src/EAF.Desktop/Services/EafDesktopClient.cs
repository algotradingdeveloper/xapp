using System.Text.Json;
using EAF.ApiClient;
using EAF.Shared.DTOs;
using EAF.Shared.Requests;
using EAF.Shared.Responses;

namespace EAF.Desktop.Services;

/// <summary>
/// Desktop-specific wrapper around <see cref="EafApiClient"/> that provides token persistence
/// to a local file, current user tracking, and authentication state management.
/// </summary>
public sealed class EafDesktopClient : IDisposable
{
    private readonly EafApiClient _client;
    private readonly string _tokenFilePath;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = true
    };

    /// <summary>
    /// Gets whether the client currently holds valid authentication tokens.
    /// </summary>
    public bool IsAuthenticated => _client.AccessToken is not null;

    /// <summary>
    /// Gets the profile of the currently authenticated user, if loaded.
    /// </summary>
    public UserDto? CurrentUser { get; private set; }

    /// <summary>
    /// Gets the underlying <see cref="EafApiClient"/> for direct API access.
    /// </summary>
    public EafApiClient Api => _client;

    public EafDesktopClient(string baseUrl)
    {
        var options = new ApiClientOptions { BaseUrl = baseUrl };
        var http = new HttpClient();
        _client = new EafApiClient(http, options);

        var appData = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "EAF.Desktop");

        Directory.CreateDirectory(appData);
        _tokenFilePath = Path.Combine(appData, "tokens.json");
    }

    /// <summary>
    /// Authenticates the user and persists the returned tokens to local storage.
    /// After a successful login, loads the current user profile.
    /// </summary>
    public async Task<TokenResponse> LoginAsync(string email, string password, CancellationToken ct = default)
    {
        var request = new LoginRequest { Email = email, Password = password };
        var response = await _client.LoginAsync(request, ct);

        if (!response.MfaRequired)
        {
            await PersistTokensAsync();
            await LoadCurrentUserAsync(ct);
        }

        return response;
    }

    /// <summary>
    /// Logs out the current user, clears persisted tokens, and resets the current user.
    /// </summary>
    public async Task LogoutAsync(CancellationToken ct = default)
    {
        try
        {
            await _client.LogoutAsync(ct);
        }
        catch (HttpRequestException)
        {
            // Best-effort logout; clear local state regardless.
        }

        _client.ClearTokens();
        CurrentUser = null;
        ClearPersistedTokens();
    }

    /// <summary>
    /// Attempts to restore a previous session by loading persisted tokens and fetching the user profile.
    /// Returns true if the session was successfully restored.
    /// </summary>
    public async Task<bool> TryRestoreSessionAsync(CancellationToken ct = default)
    {
        if (!File.Exists(_tokenFilePath))
            return false;

        try
        {
            var json = await File.ReadAllTextAsync(_tokenFilePath, ct);
            var stored = JsonSerializer.Deserialize<StoredTokens>(json, JsonOptions);

            if (stored is null || string.IsNullOrEmpty(stored.AccessToken) || string.IsNullOrEmpty(stored.RefreshToken))
                return false;

            _client.SetTokens(stored.AccessToken, stored.RefreshToken);
            await LoadCurrentUserAsync(ct);
            return true;
        }
        catch (Exception)
        {
            ClearPersistedTokens();
            return false;
        }
    }

    /// <summary>
    /// Refreshes the current user profile from the API.
    /// </summary>
    public async Task LoadCurrentUserAsync(CancellationToken ct = default)
    {
        CurrentUser = await _client.GetMeAsync(ct);
    }

    private async Task PersistTokensAsync()
    {
        var stored = new StoredTokens
        {
            AccessToken = _client.AccessToken ?? string.Empty,
            RefreshToken = _client.RefreshToken ?? string.Empty
        };

        var json = JsonSerializer.Serialize(stored, JsonOptions);
        await File.WriteAllTextAsync(_tokenFilePath, json);
    }

    private void ClearPersistedTokens()
    {
        try
        {
            if (File.Exists(_tokenFilePath))
                File.Delete(_tokenFilePath);
        }
        catch (IOException)
        {
            // Best-effort deletion.
        }
    }

    public void Dispose()
    {
        _client.Dispose();
    }

    private sealed record StoredTokens
    {
        public string AccessToken { get; init; } = string.Empty;
        public string RefreshToken { get; init; } = string.Empty;
    }
}
