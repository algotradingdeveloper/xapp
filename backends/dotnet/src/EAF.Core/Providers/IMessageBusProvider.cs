namespace EAF.Core.Providers;

/// <summary>
/// Provides an abstraction for asynchronous message bus operations including
/// publishing messages to topics and subscribing to receive messages.
/// </summary>
public interface IMessageBusProvider
{
    /// <summary>
    /// Publishes a message to the specified topic.
    /// </summary>
    /// <typeparam name="T">The type of the message payload.</typeparam>
    /// <param name="topic">The topic or channel to publish the message to.</param>
    /// <param name="message">The message payload.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    Task PublishAsync<T>(string topic, T message, CancellationToken ct = default) where T : class;

    /// <summary>
    /// Subscribes to a topic and invokes the handler for each received message.
    /// </summary>
    /// <typeparam name="T">The type of the message payload to deserialize.</typeparam>
    /// <param name="topic">The topic or channel to subscribe to.</param>
    /// <param name="handler">The asynchronous handler invoked for each received message.</param>
    /// <param name="ct">A cancellation token to observe. Cancelling this token unsubscribes from the topic.</param>
    Task SubscribeAsync<T>(string topic, Func<T, CancellationToken, Task> handler, CancellationToken ct = default) where T : class;
}
