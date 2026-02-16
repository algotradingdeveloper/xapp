namespace EAF.Core.Features;

/// <summary>
/// Provides feature flag evaluation for controlling feature availability at runtime.
/// Implementations may source feature flags from configuration files, databases,
/// or external feature management services.
/// </summary>
public interface IFeatureManager
{
    /// <summary>
    /// Determines whether the specified feature is currently enabled.
    /// </summary>
    /// <param name="featureName">The name of the feature to evaluate.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    /// <returns><c>true</c> if the feature is enabled; otherwise, <c>false</c>.</returns>
    Task<bool> IsEnabledAsync(string featureName, CancellationToken ct = default);
}
