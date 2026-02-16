namespace EAF.Core.Events;

/// <summary>
/// Dispatches domain events to their registered handlers. Implementations may dispatch
/// events synchronously, asynchronously, or via a message bus depending on requirements.
/// </summary>
public interface IDomainEventDispatcher
{
    /// <summary>
    /// Dispatches a domain event to all registered handlers.
    /// </summary>
    /// <param name="domainEvent">The domain event to dispatch.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    Task DispatchAsync(IDomainEvent domainEvent, CancellationToken ct = default);
}
