using System.Text.Json;
using EAF.Core.Providers;
using Microsoft.Extensions.Logging;
using StackExchange.Redis;

namespace EAF.Infrastructure.Providers.Cache;

/// <summary>
/// Distributed cache provider backed by Redis via StackExchange.Redis.
/// Values are serialized to JSON using <see cref="System.Text.Json"/>.
/// </summary>
public sealed class RedisCacheProvider : ICacheProvider, IAsyncDisposable
{
    private readonly IConnectionMultiplexer _redis;
    private readonly ILogger<RedisCacheProvider> _logger;

    private static readonly JsonSerializerOptions SerializerOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull
    };

    public RedisCacheProvider(IConnectionMultiplexer redis, ILogger<RedisCacheProvider> logger)
    {
        _redis = redis ?? throw new ArgumentNullException(nameof(redis));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public async Task<T?> GetAsync<T>(string key, CancellationToken ct = default) where T : class
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(key);

        try
        {
            var db = _redis.GetDatabase();
            var value = await db.StringGetAsync(key);

            if (value.IsNullOrEmpty)
            {
                return null;
            }

            return JsonSerializer.Deserialize<T>((string)value!, SerializerOptions);
        }
        catch (RedisException ex)
        {
            _logger.LogError(ex, "Redis GET failed for key {CacheKey}", key);
            return null;
        }
    }

    /// <inheritdoc />
    public async Task SetAsync<T>(string key, T value, TimeSpan? expiration = null, CancellationToken ct = default) where T : class
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(key);
        ArgumentNullException.ThrowIfNull(value);

        try
        {
            var db = _redis.GetDatabase();
            var json = JsonSerializer.Serialize(value, SerializerOptions);
            await db.StringSetAsync(key, json, expiration);
        }
        catch (RedisException ex)
        {
            _logger.LogError(ex, "Redis SET failed for key {CacheKey}", key);
            throw;
        }
    }

    /// <inheritdoc />
    public async Task RemoveAsync(string key, CancellationToken ct = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(key);

        try
        {
            var db = _redis.GetDatabase();
            await db.KeyDeleteAsync(key);
        }
        catch (RedisException ex)
        {
            _logger.LogError(ex, "Redis DELETE failed for key {CacheKey}", key);
            throw;
        }
    }

    /// <inheritdoc />
    public async Task<bool> ExistsAsync(string key, CancellationToken ct = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(key);

        try
        {
            var db = _redis.GetDatabase();
            return await db.KeyExistsAsync(key);
        }
        catch (RedisException ex)
        {
            _logger.LogError(ex, "Redis EXISTS failed for key {CacheKey}", key);
            return false;
        }
    }

    public async ValueTask DisposeAsync()
    {
        if (_redis is IAsyncDisposable disposable)
        {
            await disposable.DisposeAsync();
        }
    }
}
