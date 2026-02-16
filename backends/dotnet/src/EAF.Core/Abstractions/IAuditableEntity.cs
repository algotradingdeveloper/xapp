namespace EAF.Core.Abstractions;

/// <summary>
/// Extends <see cref="IEntity"/> with audit tracking fields for creation and modification timestamps.
/// </summary>
public interface IAuditableEntity : IEntity
{
    /// <summary>
    /// Gets the timestamp when this entity was created.
    /// </summary>
    DateTimeOffset CreatedAt { get; }

    /// <summary>
    /// Gets the timestamp when this entity was last updated, or <c>null</c> if it has never been modified.
    /// </summary>
    DateTimeOffset? UpdatedAt { get; }
}
