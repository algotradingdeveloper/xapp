namespace EAF.Core.Abstractions;

/// <summary>
/// Generic repository interface providing standard CRUD operations for domain entities.
/// </summary>
/// <typeparam name="T">The entity type this repository manages. Must be a class implementing <see cref="IEntity"/>.</typeparam>
public interface IRepository<T> where T : class, IEntity
{
    /// <summary>
    /// Retrieves an entity by its unique identifier.
    /// </summary>
    /// <param name="id">The unique identifier of the entity.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    /// <returns>The entity if found; otherwise, <c>null</c>.</returns>
    Task<T?> GetByIdAsync(Guid id, CancellationToken ct = default);

    /// <summary>
    /// Retrieves all entities of this type.
    /// </summary>
    /// <param name="ct">A cancellation token to observe.</param>
    /// <returns>A read-only list of all entities.</returns>
    Task<IReadOnlyList<T>> GetAllAsync(CancellationToken ct = default);

    /// <summary>
    /// Adds a new entity to the repository.
    /// </summary>
    /// <param name="entity">The entity to add.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    /// <returns>The added entity, potentially with generated fields populated.</returns>
    Task<T> AddAsync(T entity, CancellationToken ct = default);

    /// <summary>
    /// Updates an existing entity in the repository.
    /// </summary>
    /// <param name="entity">The entity with updated values.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    Task UpdateAsync(T entity, CancellationToken ct = default);

    /// <summary>
    /// Deletes an entity from the repository.
    /// </summary>
    /// <param name="entity">The entity to delete.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    Task DeleteAsync(T entity, CancellationToken ct = default);

    /// <summary>
    /// Returns a queryable for building custom queries against the entity set.
    /// </summary>
    /// <returns>An <see cref="IQueryable{T}"/> for composing LINQ queries.</returns>
    IQueryable<T> Query();
}
