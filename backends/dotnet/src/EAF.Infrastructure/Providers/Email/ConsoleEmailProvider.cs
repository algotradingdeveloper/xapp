using EAF.Core.Providers;
using Microsoft.Extensions.Logging;

namespace EAF.Infrastructure.Providers.Email;

/// <summary>
/// Email provider that logs outbound emails to the console via <see cref="ILogger"/>.
/// Intended for development and testing only; does not actually deliver emails.
/// </summary>
public sealed class ConsoleEmailProvider : IEmailProvider
{
    private readonly ILogger<ConsoleEmailProvider> _logger;

    public ConsoleEmailProvider(ILogger<ConsoleEmailProvider> logger)
    {
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public Task SendAsync(
        string recipient,
        string subject,
        string htmlBody,
        string? plainBody = null,
        CancellationToken ct = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(recipient);
        ArgumentException.ThrowIfNullOrWhiteSpace(subject);

        _logger.LogInformation(
            "Email sent (console provider):\n" +
            "  To:      {Recipient}\n" +
            "  Subject: {Subject}\n" +
            "  Plain:   {PlainBody}\n" +
            "  HTML:    {HtmlBody}",
            recipient,
            subject,
            plainBody ?? "(none)",
            htmlBody);

        return Task.CompletedTask;
    }
}
