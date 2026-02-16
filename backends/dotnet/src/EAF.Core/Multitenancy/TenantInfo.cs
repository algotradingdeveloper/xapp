namespace EAF.Core.Multitenancy;

/// <summary>
/// Represents the identifying information for a tenant (organization) within the multi-tenant system.
/// </summary>
/// <param name="Id">The unique identifier of the tenant.</param>
/// <param name="Slug">The URL-friendly slug used to identify the tenant in routes and subdomains.</param>
/// <param name="Name">The display name of the tenant.</param>
public sealed record TenantInfo(Guid Id, string Slug, string Name);
