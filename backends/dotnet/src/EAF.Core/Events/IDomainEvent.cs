namespace EAF.Core.Events;

/// <summary>
/// Represents a domain event that captures something meaningful that happened in the domain.
/// Domain events are dispatched after an entity state change to notify other parts of the system.
/// </summary>
public interface IDomainEvent
{
    /// <summary>
    /// Gets the timestamp when this domain event occurred.
    /// </summary>
    DateTimeOffset OccurredAt { get; }

    /// <summary>
    /// Gets the type name of this event, used for routing and serialization discrimination.
    /// </summary>
    string EventType { get; }
}
