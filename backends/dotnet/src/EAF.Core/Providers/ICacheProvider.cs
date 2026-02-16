namespace EAF.Core.Providers;

/// <summary>
/// Provides a distributed caching abstraction for storing and retrieving serialized objects.
/// </summary>
public interface ICacheProvider
{
    /// <summary>
    /// Retrieves a cached value by its key.
    /// </summary>
    /// <typeparam name="T">The type to deserialize the cached value into.</typeparam>
    /// <param name="key">The cache key.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    /// <returns>The deserialized value if found; otherwise, <c>null</c>.</returns>
    Task<T?> GetAsync<T>(string key, CancellationToken ct = default) where T : class;

    /// <summary>
    /// Stores a value in the cache with an optional expiration.
    /// </summary>
    /// <typeparam name="T">The type of the value to cache.</typeparam>
    /// <param name="key">The cache key.</param>
    /// <param name="value">The value to store.</param>
    /// <param name="expiration">Optional time-to-live for the cached entry. If <c>null</c>, the entry does not expire.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    Task SetAsync<T>(string key, T value, TimeSpan? expiration = null, CancellationToken ct = default) where T : class;

    /// <summary>
    /// Removes a cached entry by its key.
    /// </summary>
    /// <param name="key">The cache key to remove.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    Task RemoveAsync(string key, CancellationToken ct = default);

    /// <summary>
    /// Checks whether a cache entry exists for the specified key.
    /// </summary>
    /// <param name="key">The cache key to check.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    /// <returns><c>true</c> if the key exists in the cache; otherwise, <c>false</c>.</returns>
    Task<bool> ExistsAsync(string key, CancellationToken ct = default);
}
