using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Logging;
using StackExchange.Redis;

namespace EAF.Infrastructure.HealthChecks;

/// <summary>
/// Health check that verifies connectivity to Redis by executing a <c>PING</c> command.
/// </summary>
public sealed class RedisHealthCheck : IHealthCheck
{
    private readonly IConnectionMultiplexer _redis;
    private readonly ILogger<RedisHealthCheck> _logger;

    public RedisHealthCheck(IConnectionMultiplexer redis, ILogger<RedisHealthCheck> logger)
    {
        _redis = redis ?? throw new ArgumentNullException(nameof(redis));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var db = _redis.GetDatabase();
            var latency = await db.PingAsync();

            if (latency.TotalMilliseconds < 1000)
            {
                return HealthCheckResult.Healthy(
                    $"Redis connection is healthy. Latency: {latency.TotalMilliseconds:F1}ms.");
            }

            _logger.LogWarning("Redis health check: high latency ({Latency}ms)", latency.TotalMilliseconds);
            return HealthCheckResult.Degraded(
                $"Redis connection is slow. Latency: {latency.TotalMilliseconds:F1}ms.");
        }
        catch (RedisConnectionException ex)
        {
            _logger.LogError(ex, "Redis health check failed: connection error");
            return HealthCheckResult.Unhealthy("Unable to connect to Redis.", ex);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Redis health check threw an exception");
            return HealthCheckResult.Unhealthy("Redis health check failed.", ex);
        }
    }
}
