namespace EAF.Core.Providers;

/// <summary>
/// Marker interface for database provider registration. Implementations of this interface
/// configure the underlying database engine (e.g., PostgreSQL, SQL Server, SQLite) and
/// register it with the dependency injection container.
/// </summary>
public interface IDatabaseProvider
{
}
