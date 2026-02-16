namespace EAF.Infrastructure;

/// <summary>
/// Configuration options for the EAF infrastructure layer.
/// Controls which provider implementations are registered for each infrastructure concern.
/// Bind from <c>appsettings.json</c> under the <c>"Infrastructure"</c> section.
/// </summary>
public sealed class InfrastructureOptions
{
    public const string SectionName = "Infrastructure";

    /// <summary>
    /// The database provider to use. Supported values: "Postgres", "InMemory".
    /// Defaults to "Postgres".
    /// </summary>
    public string DatabaseProvider { get; set; } = "Postgres";

    /// <summary>
    /// PostgreSQL connection string. Required when <see cref="DatabaseProvider"/> is "Postgres".
    /// </summary>
    public string ConnectionString { get; set; } = string.Empty;

    /// <summary>
    /// The cache provider to use. Supported values: "Redis", "InMemory".
    /// Defaults to "Redis".
    /// </summary>
    public string CacheProvider { get; set; } = "Redis";

    /// <summary>
    /// Redis connection string. Required when <see cref="CacheProvider"/> is "Redis".
    /// </summary>
    public string RedisConnectionString { get; set; } = "localhost:6379";

    /// <summary>
    /// The message bus provider to use. Supported values: "InMemory".
    /// Defaults to "InMemory".
    /// </summary>
    public string MessageBusProvider { get; set; } = "InMemory";

    /// <summary>
    /// The storage provider to use. Supported values: "Local".
    /// Defaults to "Local".
    /// </summary>
    public string StorageProvider { get; set; } = "Local";

    /// <summary>
    /// Base path for local file storage. Used when <see cref="StorageProvider"/> is "Local".
    /// </summary>
    public string LocalStoragePath { get; set; } = "./data/storage";

    /// <summary>
    /// The email provider to use. Supported values: "Console".
    /// Defaults to "Console".
    /// </summary>
    public string EmailProvider { get; set; } = "Console";

    /// <summary>
    /// Whether to register health check services.
    /// </summary>
    public bool EnableHealthChecks { get; set; } = true;
}
