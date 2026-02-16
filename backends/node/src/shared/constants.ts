// ──────────────────────────────────────────────
// System Roles
// ──────────────────────────────────────────────

export const SystemRoles = {
  /** Platform-wide super administrator with unrestricted access. */
  SUPER_ADMIN: "super_admin",
  /** Organization-level administrator with full access within their org. */
  ORG_ADMIN: "org_admin",
  /** Standard organization member with default read/write permissions. */
  ORG_MEMBER: "org_member",
  /** Read-only organization member. */
  ORG_VIEWER: "org_viewer",
} as const;

export type SystemRole = (typeof SystemRoles)[keyof typeof SystemRoles];

// ──────────────────────────────────────────────
// Permissions
// ──────────────────────────────────────────────

export const Permissions = {
  Users: {
    READ: "users.read",
    CREATE: "users.create",
    UPDATE: "users.update",
    DELETE: "users.delete",
  },
  Organizations: {
    READ: "organizations.read",
    CREATE: "organizations.create",
    UPDATE: "organizations.update",
    DELETE: "organizations.delete",
  },
  Teams: {
    READ: "teams.read",
    CREATE: "teams.create",
    UPDATE: "teams.update",
    DELETE: "teams.delete",
  },
  Devices: {
    READ: "devices.read",
    CREATE: "devices.create",
    UPDATE: "devices.update",
    DELETE: "devices.delete",
  },
  Roles: {
    READ: "roles.read",
    CREATE: "roles.create",
    UPDATE: "roles.update",
    DELETE: "roles.delete",
  },
  ApiKeys: {
    READ: "apikeys.read",
    CREATE: "apikeys.create",
    UPDATE: "apikeys.update",
    DELETE: "apikeys.delete",
  },
} as const;

// ──────────────────────────────────────────────
// Error Codes
// ──────────────────────────────────────────────

export const ErrorCodes = {
  // Validation
  VALIDATION_FAILED: "VALIDATION_FAILED",

  // Resource
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",

  // Authentication
  UNAUTHORIZED: "UNAUTHORIZED",
  INVALID_CREDENTIALS: "INVALID_CREDENTIALS",
  ACCOUNT_LOCKED: "ACCOUNT_LOCKED",
  ACCOUNT_DISABLED: "ACCOUNT_DISABLED",

  // Authorization
  FORBIDDEN: "FORBIDDEN",

  // MFA
  MFA_REQUIRED: "MFA_REQUIRED",
  MFA_INVALID: "MFA_INVALID",

  // Tokens
  TOKEN_EXPIRED: "TOKEN_EXPIRED",
  TOKEN_INVALID: "TOKEN_INVALID",

  // Rate Limiting
  RATE_LIMIT_EXCEEDED: "RATE_LIMIT_EXCEEDED",

  // Server
  INTERNAL_ERROR: "INTERNAL_ERROR",
  SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE",
} as const;

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];

// ──────────────────────────────────────────────
// Entity statuses
// ──────────────────────────────────────────────

export const UserStatuses = {
  ACTIVE: "active",
  INACTIVE: "inactive",
  SUSPENDED: "suspended",
} as const;

export type UserStatus = (typeof UserStatuses)[keyof typeof UserStatuses];

export const OrganizationStatuses = {
  ACTIVE: "active",
  SUSPENDED: "suspended",
  ARCHIVED: "archived",
} as const;

export type OrganizationStatus = (typeof OrganizationStatuses)[keyof typeof OrganizationStatuses];

export const OrganizationPlans = {
  FREE: "free",
  STARTER: "starter",
  PROFESSIONAL: "professional",
  ENTERPRISE: "enterprise",
} as const;

export type OrganizationPlan = (typeof OrganizationPlans)[keyof typeof OrganizationPlans];

export const DeviceTypes = {
  DESKTOP: "desktop",
  MOBILE: "mobile",
  TABLET: "tablet",
  SERVER: "server",
  IOT: "iot",
  OTHER: "other",
} as const;

export type DeviceType = (typeof DeviceTypes)[keyof typeof DeviceTypes];

export const TeamRoles = {
  LEAD: "lead",
  MEMBER: "member",
} as const;

export type TeamRole = (typeof TeamRoles)[keyof typeof TeamRoles];

export const ApiKeyStatuses = {
  ACTIVE: "active",
  REVOKED: "revoked",
  EXPIRED: "expired",
} as const;

export type ApiKeyStatus = (typeof ApiKeyStatuses)[keyof typeof ApiKeyStatuses];
