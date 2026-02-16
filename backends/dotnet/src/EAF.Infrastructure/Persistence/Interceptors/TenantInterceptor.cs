using EAF.Core.Abstractions;
using EAF.Core.Multitenancy;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace EAF.Infrastructure.Persistence.Interceptors;

/// <summary>
/// EF Core save-changes interceptor that automatically sets the <see cref="ITenantEntity.OrganizationId"/>
/// on newly added entities using the current <see cref="ITenantContext"/>.
/// </summary>
public sealed class TenantInterceptor : SaveChangesInterceptor
{
    private readonly ITenantContext _tenantContext;

    public TenantInterceptor(ITenantContext tenantContext)
    {
        _tenantContext = tenantContext ?? throw new ArgumentNullException(nameof(tenantContext));
    }

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData,
        InterceptionResult<int> result,
        CancellationToken cancellationToken = default)
    {
        if (eventData.Context is not null)
        {
            ApplyTenantId(eventData.Context);
        }

        return base.SavingChangesAsync(eventData, result, cancellationToken);
    }

    public override InterceptionResult<int> SavingChanges(
        DbContextEventData eventData,
        InterceptionResult<int> result)
    {
        if (eventData.Context is not null)
        {
            ApplyTenantId(eventData.Context);
        }

        return base.SavingChanges(eventData, result);
    }

    private void ApplyTenantId(DbContext context)
    {
        if (!_tenantContext.IsMultiTenant || _tenantContext.TenantId is null)
        {
            return;
        }

        var organizationId = _tenantContext.TenantId.Value;

        foreach (var entry in context.ChangeTracker.Entries<ITenantEntity>())
        {
            if (entry.State != EntityState.Added)
            {
                continue;
            }

            var currentOrgId = entry.Property(e => e.OrganizationId).CurrentValue;

            // Only set if not already explicitly assigned.
            if (currentOrgId == Guid.Empty)
            {
                entry.Property(e => e.OrganizationId).CurrentValue = organizationId;
            }
        }
    }
}
