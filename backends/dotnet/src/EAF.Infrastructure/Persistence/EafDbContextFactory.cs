using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace EAF.Infrastructure.Persistence;

/// <summary>
/// Design-time factory for <see cref="EafDbContext"/> used by EF Core tooling (e.g., migrations).
/// Configures a default PostgreSQL connection that can be overridden via the
/// <c>EAF_CONNECTION_STRING</c> environment variable.
/// </summary>
public sealed class EafDbContextFactory : IDesignTimeDbContextFactory<EafDbContext>
{
    private const string DefaultConnectionString =
        "Host=localhost;Port=5432;Database=eaf;Username=eaf;Password=eaf;Include Error Detail=true";

    public EafDbContext CreateDbContext(string[] args)
    {
        var connectionString = Environment.GetEnvironmentVariable("EAF_CONNECTION_STRING")
                               ?? DefaultConnectionString;

        var optionsBuilder = new DbContextOptionsBuilder<EafDbContext>();
        optionsBuilder.UseNpgsql(connectionString, npgsql =>
        {
            npgsql.MigrationsAssembly(typeof(EafDbContext).Assembly.FullName);
            npgsql.EnableRetryOnFailure(maxRetryCount: 3);
        });

        return new EafDbContext(optionsBuilder.Options);
    }
}
