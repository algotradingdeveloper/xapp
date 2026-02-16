using System.Security.Claims;
using EAF.Core.Multitenancy;

namespace EAF.Api.Middleware;

public class TenantResolutionMiddleware
{
    private const string TenantHeader = "X-Tenant-Id";
    private readonly RequestDelegate _next;

    public TenantResolutionMiddleware(RequestDelegate next)
    {
        _next = next;
    }

    public async Task InvokeAsync(HttpContext context, ITenantContext tenantContext)
    {
        if (tenantContext is not TenantContextAccessor accessor)
        {
            await _next(context);
            return;
        }

        // Priority 1: JWT org_id claim
        var orgIdClaim = context.User.FindFirstValue("org_id");
        if (Guid.TryParse(orgIdClaim, out var orgId))
        {
            accessor.SetTenant(orgId);
            await _next(context);
            return;
        }

        // Priority 2: X-Tenant-Id header
        var headerValue = context.Request.Headers[TenantHeader].FirstOrDefault();
        if (Guid.TryParse(headerValue, out var headerOrgId))
        {
            accessor.SetTenant(headerOrgId);
            await _next(context);
            return;
        }

        // Priority 3: Subdomain
        var host = context.Request.Host.Host;
        var parts = host.Split('.');
        if (parts.Length > 2)
        {
            accessor.SetTenantSlug(parts[0]);
        }

        await _next(context);
    }
}

public class TenantContextAccessor : ITenantContext
{
    public Guid? TenantId { get; private set; }
    public string? TenantSlug { get; private set; }
    public bool IsMultiTenant => TenantId.HasValue || TenantSlug is not null;

    public void SetTenant(Guid tenantId)
    {
        TenantId = tenantId;
    }

    public void SetTenantSlug(string slug)
    {
        TenantSlug = slug;
    }
}
