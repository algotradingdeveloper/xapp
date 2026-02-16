using EAF.Core.Providers;
using EAF.Infrastructure.Persistence;
using EAF.Infrastructure.Persistence.Interceptors;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace EAF.Infrastructure.Providers.Database;

/// <summary>
/// Configures PostgreSQL as the database provider for <see cref="EafDbContext"/> using Npgsql.
/// Registers the context, interceptors, and connection pooling options.
/// </summary>
public sealed class PostgresProvider : IDatabaseProvider
{
    /// <summary>
    /// Registers <see cref="EafDbContext"/> with the Npgsql provider on the given service collection.
    /// </summary>
    /// <param name="services">The service collection to configure.</param>
    /// <param name="connectionString">The PostgreSQL connection string.</param>
    /// <returns>The same service collection for chaining.</returns>
    public static IServiceCollection Configure(IServiceCollection services, string connectionString)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(connectionString);

        services.AddDbContext<EafDbContext>((sp, options) =>
        {
            options.UseNpgsql(connectionString, npgsql =>
            {
                npgsql.MigrationsAssembly(typeof(EafDbContext).Assembly.FullName);
                npgsql.EnableRetryOnFailure(
                    maxRetryCount: 3,
                    maxRetryDelay: TimeSpan.FromSeconds(5),
                    errorCodesToAdd: null);
                npgsql.CommandTimeout(30);
            });

            // Register interceptors from DI.
            options.AddInterceptors(
                sp.GetRequiredService<AuditInterceptor>(),
                sp.GetRequiredService<SoftDeleteInterceptor>(),
                sp.GetRequiredService<TenantInterceptor>());

            // Enable sensitive data logging only in development.
            var env = sp.GetService<Microsoft.Extensions.Hosting.IHostEnvironment>();
            if (env?.EnvironmentName == "Development")
            {
                options.EnableSensitiveDataLogging();
                options.EnableDetailedErrors();
            }

            options.UseLoggerFactory(sp.GetRequiredService<ILoggerFactory>());
        });

        return services;
    }
}
