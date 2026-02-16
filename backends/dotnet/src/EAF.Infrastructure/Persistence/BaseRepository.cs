using EAF.Core.Abstractions;
using Microsoft.EntityFrameworkCore;

namespace EAF.Infrastructure.Persistence;

/// <summary>
/// Generic repository implementation backed by <see cref="EafDbContext"/>.
/// Provides standard CRUD operations for any entity implementing <see cref="IEntity"/>.
/// </summary>
/// <typeparam name="T">The entity type this repository manages.</typeparam>
public class BaseRepository<T> : IRepository<T> where T : class, IEntity
{
    private readonly EafDbContext _dbContext;
    private readonly DbSet<T> _dbSet;

    protected EafDbContext DbContext => _dbContext;
    protected DbSet<T> DbSet => _dbSet;

    public BaseRepository(EafDbContext dbContext)
    {
        _dbContext = dbContext ?? throw new ArgumentNullException(nameof(dbContext));
        _dbSet = dbContext.Set<T>();
    }

    /// <inheritdoc />
    public async Task<T?> GetByIdAsync(Guid id, CancellationToken ct = default)
    {
        return await DbSet.FindAsync([id], ct);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<T>> GetAllAsync(CancellationToken ct = default)
    {
        return await DbSet.ToListAsync(ct);
    }

    /// <inheritdoc />
    public async Task<T> AddAsync(T entity, CancellationToken ct = default)
    {
        ArgumentNullException.ThrowIfNull(entity);

        var entry = await DbSet.AddAsync(entity, ct);
        return entry.Entity;
    }

    /// <inheritdoc />
    public Task UpdateAsync(T entity, CancellationToken ct = default)
    {
        ArgumentNullException.ThrowIfNull(entity);

        DbSet.Update(entity);
        return Task.CompletedTask;
    }

    /// <inheritdoc />
    public Task DeleteAsync(T entity, CancellationToken ct = default)
    {
        ArgumentNullException.ThrowIfNull(entity);

        DbSet.Remove(entity);
        return Task.CompletedTask;
    }

    /// <inheritdoc />
    public IQueryable<T> Query()
    {
        return DbSet.AsQueryable();
    }
}
