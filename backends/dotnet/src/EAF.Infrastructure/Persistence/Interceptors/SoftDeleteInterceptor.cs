using EAF.Core.Abstractions;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace EAF.Infrastructure.Persistence.Interceptors;

/// <summary>
/// EF Core save-changes interceptor that converts hard delete operations into soft deletes
/// for entities implementing <see cref="ISoftDeletable"/>. The entity's <c>IsDeleted</c> flag is
/// set to <c>true</c> and <c>DeletedAt</c> is stamped with the current UTC time.
/// </summary>
public sealed class SoftDeleteInterceptor : SaveChangesInterceptor
{
    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData,
        InterceptionResult<int> result,
        CancellationToken cancellationToken = default)
    {
        if (eventData.Context is not null)
        {
            ConvertDeletes(eventData.Context);
        }

        return base.SavingChangesAsync(eventData, result, cancellationToken);
    }

    public override InterceptionResult<int> SavingChanges(
        DbContextEventData eventData,
        InterceptionResult<int> result)
    {
        if (eventData.Context is not null)
        {
            ConvertDeletes(eventData.Context);
        }

        return base.SavingChanges(eventData, result);
    }

    private static void ConvertDeletes(DbContext context)
    {
        var now = DateTimeOffset.UtcNow;

        foreach (var entry in context.ChangeTracker.Entries<ISoftDeletable>())
        {
            if (entry.State != EntityState.Deleted)
            {
                continue;
            }

            // Convert the hard delete into a soft delete by changing the state to Modified.
            entry.State = EntityState.Modified;
            entry.Property(e => e.IsDeleted).CurrentValue = true;
            entry.Property(e => e.DeletedAt).CurrentValue = now;
        }
    }
}
