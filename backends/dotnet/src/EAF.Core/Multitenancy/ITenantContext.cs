namespace EAF.Core.Multitenancy;

/// <summary>
/// Provides access to the current tenant context for the active request or scope.
/// Used by infrastructure components to apply tenant-scoped query filters and data isolation.
/// </summary>
public interface ITenantContext
{
    /// <summary>
    /// Gets the unique identifier of the current tenant, or <c>null</c> if no tenant is resolved.
    /// </summary>
    Guid? TenantId { get; }

    /// <summary>
    /// Gets the URL-friendly slug of the current tenant, or <c>null</c> if no tenant is resolved.
    /// </summary>
    string? TenantSlug { get; }

    /// <summary>
    /// Gets a value indicating whether multi-tenancy is active for the current context.
    /// </summary>
    bool IsMultiTenant { get; }
}
