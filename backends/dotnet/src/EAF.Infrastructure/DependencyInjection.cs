using EAF.Core.Abstractions;
using EAF.Core.Auth;
using EAF.Core.Providers;
using EAF.Infrastructure.Auth;
using EAF.Infrastructure.Auth.OAuth;
using EAF.Infrastructure.HealthChecks;
using EAF.Infrastructure.Persistence;
using EAF.Infrastructure.Persistence.Interceptors;
using EAF.Infrastructure.Providers.Cache;
using EAF.Infrastructure.Providers.Database;
using EAF.Infrastructure.Providers.Email;
using EAF.Infrastructure.Providers.MessageBus;
using EAF.Infrastructure.Providers.Storage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using StackExchange.Redis;

namespace EAF.Infrastructure;

/// <summary>
/// Extension methods for registering all EAF infrastructure services with the dependency injection container.
/// </summary>
public static class DependencyInjection
{
    /// <summary>
    /// Registers EAF infrastructure services including the database context, repositories,
    /// unit of work, provider implementations, authentication services, and health checks.
    /// Provider selection is driven by <see cref="InfrastructureOptions"/> bound from configuration.
    /// </summary>
    /// <param name="services">The service collection to configure.</param>
    /// <param name="configuration">The application configuration.</param>
    /// <returns>The same service collection for chaining.</returns>
    public static IServiceCollection AddEafInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);

        // Bind options.
        var options = new InfrastructureOptions();
        configuration.GetSection(InfrastructureOptions.SectionName).Bind(options);
        services.Configure<InfrastructureOptions>(configuration.GetSection(InfrastructureOptions.SectionName));
        services.Configure<JwtOptions>(configuration.GetSection(JwtOptions.SectionName));

        // Register interceptors.
        services.AddSingleton<AuditInterceptor>();
        services.AddSingleton<SoftDeleteInterceptor>();
        services.AddScoped<TenantInterceptor>();

        // ── Database Provider ───────────────────────────────────────────
        RegisterDatabaseProvider(services, options);

        // ── Repositories & Unit of Work ─────────────────────────────────
        services.AddScoped(typeof(IRepository<>), typeof(BaseRepository<>));
        services.AddScoped<IUnitOfWork, UnitOfWork>();

        // ── Cache Provider ──────────────────────────────────────────────
        RegisterCacheProvider(services, options);

        // ── Message Bus Provider ────────────────────────────────────────
        RegisterMessageBusProvider(services, options);

        // ── Storage Provider ────────────────────────────────────────────
        RegisterStorageProvider(services, options);

        // ── Email Provider ──────────────────────────────────────────────
        RegisterEmailProvider(services, options);

        // ── Auth Services ───────────────────────────────────────────────
        services.AddScoped<ITokenService, JwtTokenService>();
        services.AddSingleton<IPasswordHasher, BcryptPasswordHasher>();
        services.AddScoped<IMfaService, TotpMfaService>();

        // ── OAuth Services ──────────────────────────────────────────────
        services.AddScoped<OAuthServer>();
        services.AddScoped<AuthorizationEndpoint>();
        services.AddScoped<TokenEndpoint>();
        services.AddSingleton<JwksEndpoint>();
        services.AddSingleton<OidcDiscoveryEndpoint>();

        // ── API Key Authentication ──────────────────────────────────────
        services.AddAuthentication()
            .AddScheme<ApiKeyAuthOptions, ApiKeyAuthHandler>(ApiKeyAuthHandler.SchemeName, _ => { });

        // ── Health Checks ───────────────────────────────────────────────
        if (options.EnableHealthChecks)
        {
            RegisterHealthChecks(services, options);
        }

        return services;
    }

    private static void RegisterDatabaseProvider(IServiceCollection services, InfrastructureOptions options)
    {
        switch (options.DatabaseProvider.ToUpperInvariant())
        {
            case "POSTGRES":
            case "POSTGRESQL":
                PostgresProvider.Configure(services, options.ConnectionString);
                services.AddSingleton<IDatabaseProvider, PostgresProvider>();
                break;

            case "INMEMORY":
                services.AddDbContext<EafDbContext>((sp, dbOptions) =>
                {
                    dbOptions.UseInMemoryDatabase("EafInMemory");
                    dbOptions.AddInterceptors(
                        sp.GetRequiredService<AuditInterceptor>(),
                        sp.GetRequiredService<SoftDeleteInterceptor>());
                });
                break;

            default:
                throw new InvalidOperationException(
                    $"Unsupported database provider: '{options.DatabaseProvider}'. " +
                    "Supported values: 'Postgres', 'InMemory'.");
        }
    }

    private static void RegisterCacheProvider(IServiceCollection services, InfrastructureOptions options)
    {
        switch (options.CacheProvider.ToUpperInvariant())
        {
            case "REDIS":
                services.AddSingleton<IConnectionMultiplexer>(_ =>
                    ConnectionMultiplexer.Connect(options.RedisConnectionString));
                services.AddSingleton<ICacheProvider, RedisCacheProvider>();
                break;

            case "INMEMORY":
                services.AddSingleton<ICacheProvider, InMemoryCacheProvider>();
                break;

            default:
                throw new InvalidOperationException(
                    $"Unsupported cache provider: '{options.CacheProvider}'. " +
                    "Supported values: 'Redis', 'InMemory'.");
        }
    }

    private static void RegisterMessageBusProvider(IServiceCollection services, InfrastructureOptions options)
    {
        switch (options.MessageBusProvider.ToUpperInvariant())
        {
            case "INMEMORY":
                services.AddSingleton<IMessageBusProvider, InMemoryMessageBusProvider>();
                break;

            default:
                throw new InvalidOperationException(
                    $"Unsupported message bus provider: '{options.MessageBusProvider}'. " +
                    "Supported values: 'InMemory'.");
        }
    }

    private static void RegisterStorageProvider(IServiceCollection services, InfrastructureOptions options)
    {
        switch (options.StorageProvider.ToUpperInvariant())
        {
            case "LOCAL":
                services.AddSingleton<IStorageProvider>(sp =>
                    new LocalStorageProvider(
                        options.LocalStoragePath,
                        sp.GetRequiredService<Microsoft.Extensions.Logging.ILogger<LocalStorageProvider>>()));
                break;

            default:
                throw new InvalidOperationException(
                    $"Unsupported storage provider: '{options.StorageProvider}'. " +
                    "Supported values: 'Local'.");
        }
    }

    private static void RegisterEmailProvider(IServiceCollection services, InfrastructureOptions options)
    {
        switch (options.EmailProvider.ToUpperInvariant())
        {
            case "CONSOLE":
                services.AddSingleton<IEmailProvider, ConsoleEmailProvider>();
                break;

            default:
                throw new InvalidOperationException(
                    $"Unsupported email provider: '{options.EmailProvider}'. " +
                    "Supported values: 'Console'.");
        }
    }

    private static void RegisterHealthChecks(IServiceCollection services, InfrastructureOptions options)
    {
        var healthChecksBuilder = services.AddHealthChecks();

        healthChecksBuilder.AddCheck<DatabaseHealthCheck>(
            "database",
            tags: ["ready", "db"]);

        if (string.Equals(options.CacheProvider, "Redis", StringComparison.OrdinalIgnoreCase))
        {
            healthChecksBuilder.AddCheck<RedisHealthCheck>(
                "redis",
                tags: ["ready", "cache"]);
        }
    }
}
