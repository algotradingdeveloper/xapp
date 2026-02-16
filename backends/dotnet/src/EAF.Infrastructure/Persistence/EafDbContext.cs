using EAF.Core.Abstractions;
using EAF.Core.Multitenancy;
using EAF.Infrastructure.Domain;
using Microsoft.EntityFrameworkCore;

namespace EAF.Infrastructure.Persistence;

/// <summary>
/// The primary Entity Framework Core database context for the EAF platform.
/// Applies multi-tenant global query filters and discovers entity configurations from module assemblies.
/// </summary>
public sealed class EafDbContext : DbContext
{
    private readonly ITenantContext? _tenantContext;

    public EafDbContext(DbContextOptions<EafDbContext> options, ITenantContext? tenantContext = null)
        : base(options)
    {
        _tenantContext = tenantContext;
    }

    // Auth entities owned by Infrastructure
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<OAuthClient> OAuthClients => Set<OAuthClient>();
    public DbSet<AuthorizationCode> AuthorizationCodes => Set<AuthorizationCode>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Apply all IEntityTypeConfiguration<T> implementations from this assembly.
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(EafDbContext).Assembly);

        // Apply entity configurations from each module assembly.
        foreach (var assembly in AppDomain.CurrentDomain.GetAssemblies()
                     .Where(a => a.FullName?.StartsWith("EAF.Modules.", StringComparison.Ordinal) == true))
        {
            modelBuilder.ApplyConfigurationsFromAssembly(assembly);
        }

        // Apply multi-tenant global query filters to all entities implementing ITenantEntity.
        ApplyTenantQueryFilters(modelBuilder);
    }

    /// <summary>
    /// Applies a global query filter to every entity type that implements <see cref="ITenantEntity"/>,
    /// restricting results to the current tenant when multi-tenancy is active.
    /// </summary>
    private void ApplyTenantQueryFilters(ModelBuilder modelBuilder)
    {
        foreach (var entityType in modelBuilder.Model.GetEntityTypes())
        {
            if (!typeof(ITenantEntity).IsAssignableFrom(entityType.ClrType))
            {
                continue;
            }

            var method = typeof(EafDbContext)
                .GetMethod(nameof(ApplyTenantFilter), System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)!
                .MakeGenericMethod(entityType.ClrType);

            method.Invoke(this, [modelBuilder]);
        }
    }

    private void ApplyTenantFilter<TEntity>(ModelBuilder modelBuilder)
        where TEntity : class, ITenantEntity
    {
        modelBuilder.Entity<TEntity>().HasQueryFilter(
            e => _tenantContext == null
                 || !_tenantContext.IsMultiTenant
                 || e.OrganizationId == _tenantContext.TenantId);
    }
}
