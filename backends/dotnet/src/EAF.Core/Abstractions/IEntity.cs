namespace EAF.Core.Abstractions;

/// <summary>
/// Base interface for all domain entities. Every entity must have a unique identifier.
/// </summary>
public interface IEntity
{
    /// <summary>
    /// Gets the unique identifier for this entity.
    /// </summary>
    Guid Id { get; }
}
