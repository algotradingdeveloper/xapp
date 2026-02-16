namespace EAF.Core.Abstractions;

/// <summary>
/// Extends <see cref="IEntity"/> with multi-tenancy support by associating the entity with an organization.
/// </summary>
public interface ITenantEntity : IEntity
{
    /// <summary>
    /// Gets the identifier of the organization (tenant) that owns this entity.
    /// </summary>
    Guid OrganizationId { get; }
}
