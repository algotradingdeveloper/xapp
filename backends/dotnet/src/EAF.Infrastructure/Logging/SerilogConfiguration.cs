using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Serilog;
using Serilog.Events;

namespace EAF.Infrastructure.Logging;

/// <summary>
/// Provides extension methods to configure Serilog with console and Seq sinks,
/// including enrichment with correlation IDs and environment metadata.
/// </summary>
public static class SerilogConfiguration
{
    /// <summary>
    /// Configures Serilog as the logging provider with structured logging to console and Seq.
    /// Reads additional configuration from the <c>"Serilog"</c> section in <see cref="IConfiguration"/>.
    /// </summary>
    /// <param name="builder">The host builder to configure.</param>
    /// <returns>The same host builder for chaining.</returns>
    public static IHostBuilder UseEafSerilog(this IHostBuilder builder)
    {
        return builder.UseSerilog((context, services, loggerConfiguration) =>
        {
            var configuration = context.Configuration;

            loggerConfiguration
                .ReadFrom.Configuration(configuration)
                .ReadFrom.Services(services)
                .Enrich.FromLogContext()
                .Enrich.WithProperty("Application", "EAF")
                .Enrich.WithProperty("MachineName", Environment.MachineName)
                .Enrich.WithProperty("Environment", context.HostingEnvironment.EnvironmentName)
                .Enrich.WithCorrelationId()
                .MinimumLevel.Override("Microsoft", LogEventLevel.Warning)
                .MinimumLevel.Override("Microsoft.EntityFrameworkCore", LogEventLevel.Warning)
                .MinimumLevel.Override("System", LogEventLevel.Warning);

            // Console sink - always enabled.
            loggerConfiguration.WriteTo.Console(
                outputTemplate: "[{Timestamp:HH:mm:ss} {Level:u3}] {SourceContext}{NewLine}" +
                                "  {Message:lj}{NewLine}" +
                                "  {Properties:j}{NewLine}" +
                                "{Exception}");

            // Seq sink - enabled when SeqUrl is configured.
            var seqUrl = configuration.GetValue<string>("Seq:Url");
            if (!string.IsNullOrWhiteSpace(seqUrl))
            {
                var seqApiKey = configuration.GetValue<string>("Seq:ApiKey");
                loggerConfiguration.WriteTo.Seq(seqUrl, apiKey: seqApiKey);
            }

            // Set minimum level from configuration, defaulting to Information.
            var minimumLevel = context.HostingEnvironment.IsDevelopment()
                ? LogEventLevel.Debug
                : LogEventLevel.Information;

            loggerConfiguration.MinimumLevel.Is(minimumLevel);
        });
    }
}

/// <summary>
/// Serilog enricher that adds a CorrelationId property from the current log context.
/// If no correlation ID is present, a new one is generated.
/// </summary>
internal sealed class CorrelationIdEnricher : Serilog.Core.ILogEventEnricher
{
    private const string PropertyName = "CorrelationId";

    public void Enrich(LogEvent logEvent, Serilog.Core.ILogEventPropertyFactory propertyFactory)
    {
        if (logEvent.Properties.ContainsKey(PropertyName))
        {
            return;
        }

        var correlationId = Guid.NewGuid().ToString("N")[..8];
        var property = propertyFactory.CreateProperty(PropertyName, correlationId);
        logEvent.AddPropertyIfAbsent(property);
    }
}

/// <summary>
/// Extension methods for Serilog logger configuration.
/// </summary>
internal static class LoggerEnrichmentExtensions
{
    /// <summary>
    /// Enriches log events with a correlation ID.
    /// </summary>
    public static LoggerConfiguration WithCorrelationId(this Serilog.Configuration.LoggerEnrichmentConfiguration enrichmentConfiguration)
    {
        ArgumentNullException.ThrowIfNull(enrichmentConfiguration);
        return enrichmentConfiguration.With<CorrelationIdEnricher>();
    }
}
