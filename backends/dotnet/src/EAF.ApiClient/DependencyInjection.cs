using Microsoft.Extensions.DependencyInjection;

namespace EAF.ApiClient;

/// <summary>
/// Extension methods for registering <see cref="EafApiClient"/> with the dependency injection container.
/// </summary>
public static class DependencyInjection
{
    /// <summary>
    /// Registers <see cref="EafApiClient"/> as a typed HTTP client using <see cref="IHttpClientFactory"/>.
    /// </summary>
    /// <param name="services">The service collection to register services with.</param>
    /// <param name="configure">An action to configure <see cref="ApiClientOptions"/>.</param>
    /// <returns>The <see cref="IHttpClientBuilder"/> for further HTTP client configuration.</returns>
    public static IHttpClientBuilder AddEafApiClient(
        this IServiceCollection services,
        Action<ApiClientOptions> configure)
    {
        var options = new ApiClientOptions { BaseUrl = string.Empty };
        configure(options);

        if (string.IsNullOrWhiteSpace(options.BaseUrl))
            throw new ArgumentException("ApiClientOptions.BaseUrl must be specified.", nameof(configure));

        services.AddSingleton(options);

        return services.AddHttpClient<EafApiClient>((sp, httpClient) =>
        {
            var opts = sp.GetRequiredService<ApiClientOptions>();
            httpClient.BaseAddress = new Uri(opts.BaseUrl.TrimEnd('/') + "/");
            httpClient.Timeout = opts.Timeout;
        });
    }
}
