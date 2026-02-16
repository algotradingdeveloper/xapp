using System.Collections.Concurrent;
using System.Text.Json;
using EAF.Core.Providers;

namespace EAF.Infrastructure.Providers.Cache;

/// <summary>
/// In-memory cache provider using <see cref="ConcurrentDictionary{TKey,TValue}"/>.
/// Intended for development and testing only; not suitable for distributed deployments.
/// </summary>
public sealed class InMemoryCacheProvider : ICacheProvider
{
    private readonly ConcurrentDictionary<string, CacheEntry> _cache = new();

    /// <inheritdoc />
    public Task<T?> GetAsync<T>(string key, CancellationToken ct = default) where T : class
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(key);

        if (!_cache.TryGetValue(key, out var entry))
        {
            return Task.FromResult<T?>(null);
        }

        // Check TTL expiration.
        if (entry.ExpiresAt.HasValue && entry.ExpiresAt.Value <= DateTimeOffset.UtcNow)
        {
            _cache.TryRemove(key, out _);
            return Task.FromResult<T?>(null);
        }

        var deserialized = JsonSerializer.Deserialize<T>(entry.Json);
        return Task.FromResult(deserialized);
    }

    /// <inheritdoc />
    public Task SetAsync<T>(string key, T value, TimeSpan? expiration = null, CancellationToken ct = default) where T : class
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(key);
        ArgumentNullException.ThrowIfNull(value);

        var json = JsonSerializer.Serialize(value);
        var expiresAt = expiration.HasValue ? DateTimeOffset.UtcNow.Add(expiration.Value) : (DateTimeOffset?)null;

        _cache[key] = new CacheEntry(json, expiresAt);
        return Task.CompletedTask;
    }

    /// <inheritdoc />
    public Task RemoveAsync(string key, CancellationToken ct = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(key);

        _cache.TryRemove(key, out _);
        return Task.CompletedTask;
    }

    /// <inheritdoc />
    public Task<bool> ExistsAsync(string key, CancellationToken ct = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(key);

        if (!_cache.TryGetValue(key, out var entry))
        {
            return Task.FromResult(false);
        }

        if (entry.ExpiresAt.HasValue && entry.ExpiresAt.Value <= DateTimeOffset.UtcNow)
        {
            _cache.TryRemove(key, out _);
            return Task.FromResult(false);
        }

        return Task.FromResult(true);
    }

    private sealed record CacheEntry(string Json, DateTimeOffset? ExpiresAt);
}
