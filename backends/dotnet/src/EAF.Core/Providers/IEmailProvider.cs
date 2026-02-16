namespace EAF.Core.Providers;

/// <summary>
/// Provides an abstraction for sending email messages through various email delivery services.
/// </summary>
public interface IEmailProvider
{
    /// <summary>
    /// Sends an email message to the specified recipient.
    /// </summary>
    /// <param name="recipient">The recipient email address.</param>
    /// <param name="subject">The subject line of the email.</param>
    /// <param name="htmlBody">The HTML-formatted body of the email.</param>
    /// <param name="plainBody">The plain-text fallback body of the email. If <c>null</c>, only the HTML body is sent.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    Task SendAsync(string recipient, string subject, string htmlBody, string? plainBody = null, CancellationToken ct = default);
}
