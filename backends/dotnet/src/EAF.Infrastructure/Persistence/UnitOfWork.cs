using EAF.Core.Abstractions;

namespace EAF.Infrastructure.Persistence;

/// <summary>
/// Unit of work implementation that wraps the <see cref="EafDbContext"/> to coordinate
/// persistence of changes across multiple repositories within a single transaction.
/// </summary>
public sealed class UnitOfWork : IUnitOfWork
{
    private readonly EafDbContext _dbContext;
    private bool _disposed;

    public UnitOfWork(EafDbContext dbContext)
    {
        _dbContext = dbContext ?? throw new ArgumentNullException(nameof(dbContext));
    }

    /// <inheritdoc />
    public async Task<int> SaveChangesAsync(CancellationToken ct = default)
    {
        return await _dbContext.SaveChangesAsync(ct);
    }

    /// <inheritdoc />
    public void Dispose()
    {
        if (_disposed)
        {
            return;
        }

        _dbContext.Dispose();
        _disposed = true;
    }
}
