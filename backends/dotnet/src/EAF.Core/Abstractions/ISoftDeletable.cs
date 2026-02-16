namespace EAF.Core.Abstractions;

/// <summary>
/// Marks an entity as supporting soft deletion. Soft-deleted entities are excluded from
/// normal queries but retained in the data store for auditing and potential recovery.
/// </summary>
public interface ISoftDeletable
{
    /// <summary>
    /// Gets a value indicating whether this entity has been soft-deleted.
    /// </summary>
    bool IsDeleted { get; }

    /// <summary>
    /// Gets the timestamp when this entity was soft-deleted, or <c>null</c> if it has not been deleted.
    /// </summary>
    DateTimeOffset? DeletedAt { get; }
}
