namespace EAF.Shared.Constants;

/// <summary>
/// Well-known system role identifiers used for authorization throughout the application.
/// </summary>
public static class SystemRoles
{
    /// <summary>
    /// Platform-wide super administrator with unrestricted access across all organizations.
    /// </summary>
    public const string SuperAdmin = "super_admin";

    /// <summary>
    /// Organization-level administrator with full access within their organization.
    /// </summary>
    public const string OrgAdmin = "org_admin";

    /// <summary>
    /// Standard organization member with default read/write permissions.
    /// </summary>
    public const string OrgMember = "org_member";

    /// <summary>
    /// Read-only organization member with view-only permissions.
    /// </summary>
    public const string OrgViewer = "org_viewer";
}
