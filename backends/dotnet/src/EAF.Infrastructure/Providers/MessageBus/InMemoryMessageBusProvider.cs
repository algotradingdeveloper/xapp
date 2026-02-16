using System.Collections.Concurrent;
using System.Text.Json;
using System.Threading.Channels;
using EAF.Core.Providers;
using Microsoft.Extensions.Logging;

namespace EAF.Infrastructure.Providers.MessageBus;

/// <summary>
/// In-memory message bus provider using <see cref="System.Threading.Channels"/>.
/// Intended for development and testing only; not suitable for distributed deployments.
/// Messages are dispatched to all subscribers of the matching topic.
/// </summary>
public sealed class InMemoryMessageBusProvider : IMessageBusProvider
{
    private readonly ConcurrentDictionary<string, List<Func<string, CancellationToken, Task>>> _subscriptions = new();
    private readonly ILogger<InMemoryMessageBusProvider> _logger;

    public InMemoryMessageBusProvider(ILogger<InMemoryMessageBusProvider> logger)
    {
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public async Task PublishAsync<T>(string topic, T message, CancellationToken ct = default) where T : class
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(topic);
        ArgumentNullException.ThrowIfNull(message);

        var json = JsonSerializer.Serialize(message);
        _logger.LogDebug("Publishing message to topic {Topic}: {Message}", topic, json);

        if (!_subscriptions.TryGetValue(topic, out var handlers))
        {
            return;
        }

        // Snapshot the handler list to avoid modification during iteration.
        var snapshot = handlers.ToArray();
        var tasks = new List<Task>(snapshot.Length);

        foreach (var handler in snapshot)
        {
            tasks.Add(InvokeHandler(handler, topic, json, ct));
        }

        await Task.WhenAll(tasks);
    }

    /// <inheritdoc />
    public Task SubscribeAsync<T>(string topic, Func<T, CancellationToken, Task> handler, CancellationToken ct = default) where T : class
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(topic);
        ArgumentNullException.ThrowIfNull(handler);

        var handlers = _subscriptions.GetOrAdd(topic, _ => []);

        // Wrap the typed handler to accept raw JSON.
        Task RawHandler(string json, CancellationToken token)
        {
            var deserialized = JsonSerializer.Deserialize<T>(json);
            return deserialized is not null ? handler(deserialized, token) : Task.CompletedTask;
        }

        lock (handlers)
        {
            handlers.Add(RawHandler);
        }

        // Remove handler when cancellation is requested.
        ct.Register(() =>
        {
            lock (handlers)
            {
                handlers.Remove(RawHandler);
            }
        });

        _logger.LogDebug("Subscribed to topic {Topic}", topic);
        return Task.CompletedTask;
    }

    private async Task InvokeHandler(
        Func<string, CancellationToken, Task> handler,
        string topic,
        string json,
        CancellationToken ct)
    {
        try
        {
            await handler(json, ct);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error handling message on topic {Topic}", topic);
        }
    }
}
