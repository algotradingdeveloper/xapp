// ---------------------------------------------------------------------------
// System Roles
// ---------------------------------------------------------------------------

/// Platform-wide super administrator with unrestricted access.
pub const ROLE_SUPER_ADMIN: &str = "super_admin";

/// Organization-level administrator with full access within their org.
pub const ROLE_ORG_ADMIN: &str = "org_admin";

/// Standard organization member with default read/write permissions.
pub const ROLE_ORG_MEMBER: &str = "org_member";

/// Read-only organization member.
pub const ROLE_ORG_VIEWER: &str = "org_viewer";

// ---------------------------------------------------------------------------
// Permissions  (module.action pattern)
// ---------------------------------------------------------------------------

// Users
pub const PERM_USERS_READ: &str = "users.read";
pub const PERM_USERS_CREATE: &str = "users.create";
pub const PERM_USERS_UPDATE: &str = "users.update";
pub const PERM_USERS_DELETE: &str = "users.delete";

// Organizations
pub const PERM_ORGS_READ: &str = "organizations.read";
pub const PERM_ORGS_CREATE: &str = "organizations.create";
pub const PERM_ORGS_UPDATE: &str = "organizations.update";
pub const PERM_ORGS_DELETE: &str = "organizations.delete";

// Teams
pub const PERM_TEAMS_READ: &str = "teams.read";
pub const PERM_TEAMS_CREATE: &str = "teams.create";
pub const PERM_TEAMS_UPDATE: &str = "teams.update";
pub const PERM_TEAMS_DELETE: &str = "teams.delete";

// Devices
pub const PERM_DEVICES_READ: &str = "devices.read";
pub const PERM_DEVICES_CREATE: &str = "devices.create";
pub const PERM_DEVICES_UPDATE: &str = "devices.update";
pub const PERM_DEVICES_DELETE: &str = "devices.delete";

// Roles
pub const PERM_ROLES_READ: &str = "roles.read";
pub const PERM_ROLES_CREATE: &str = "roles.create";
pub const PERM_ROLES_UPDATE: &str = "roles.update";
pub const PERM_ROLES_DELETE: &str = "roles.delete";

// API Keys
pub const PERM_APIKEYS_READ: &str = "apikeys.read";
pub const PERM_APIKEYS_CREATE: &str = "apikeys.create";
pub const PERM_APIKEYS_UPDATE: &str = "apikeys.update";
pub const PERM_APIKEYS_DELETE: &str = "apikeys.delete";
