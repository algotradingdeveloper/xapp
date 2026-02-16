namespace EAF.Core.Abstractions;

/// <summary>
/// Represents a unit of work that coordinates the persistence of changes
/// across multiple repositories within a single transaction.
/// </summary>
public interface IUnitOfWork : IDisposable
{
    /// <summary>
    /// Persists all pending changes to the underlying data store.
    /// </summary>
    /// <param name="ct">A cancellation token to observe.</param>
    /// <returns>The number of state entries written to the data store.</returns>
    Task<int> SaveChangesAsync(CancellationToken ct = default);
}
