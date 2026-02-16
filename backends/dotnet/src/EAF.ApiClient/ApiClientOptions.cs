namespace EAF.ApiClient;

/// <summary>
/// Configuration options for the EAF API client.
/// </summary>
public sealed record ApiClientOptions
{
    /// <summary>
    /// The base URL of the EAF API (e.g., "https://api.example.com").
    /// </summary>
    public required string BaseUrl { get; init; }

    /// <summary>
    /// HTTP request timeout. Defaults to 30 seconds.
    /// </summary>
    public TimeSpan Timeout { get; init; } = TimeSpan.FromSeconds(30);

    /// <summary>
    /// When true, the client will automatically attempt to refresh the access token
    /// on a 401 response and retry the original request. Defaults to true.
    /// </summary>
    public bool AutoRefreshToken { get; init; } = true;
}
