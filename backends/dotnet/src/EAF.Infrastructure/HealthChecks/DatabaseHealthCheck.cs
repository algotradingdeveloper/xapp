using EAF.Infrastructure.Persistence;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Logging;

namespace EAF.Infrastructure.HealthChecks;

/// <summary>
/// Health check that verifies connectivity to the PostgreSQL database
/// by executing a simple <c>SELECT 1</c> query via the <see cref="EafDbContext"/>.
/// </summary>
public sealed class DatabaseHealthCheck : IHealthCheck
{
    private readonly EafDbContext _dbContext;
    private readonly ILogger<DatabaseHealthCheck> _logger;

    public DatabaseHealthCheck(EafDbContext dbContext, ILogger<DatabaseHealthCheck> logger)
    {
        _dbContext = dbContext ?? throw new ArgumentNullException(nameof(dbContext));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var canConnect = await _dbContext.Database.CanConnectAsync(cancellationToken);

            if (canConnect)
            {
                return HealthCheckResult.Healthy("PostgreSQL connection is healthy.");
            }

            _logger.LogWarning("PostgreSQL health check failed: unable to connect");
            return HealthCheckResult.Unhealthy("Unable to connect to PostgreSQL.");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "PostgreSQL health check threw an exception");
            return HealthCheckResult.Unhealthy("PostgreSQL health check failed.", ex);
        }
    }
}
