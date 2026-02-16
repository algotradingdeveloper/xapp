"""Well-known system roles, permissions, and error codes."""

from __future__ import annotations


class SystemRoles:
    """Well-known system role identifiers."""

    SUPER_ADMIN = "super_admin"
    ORG_ADMIN = "org_admin"
    ORG_MEMBER = "org_member"
    ORG_VIEWER = "org_viewer"

    ALL: list[str] = [SUPER_ADMIN, ORG_ADMIN, ORG_MEMBER, ORG_VIEWER]


class Permissions:
    """Granular permission strings following ``{module}.{action}`` convention."""

    class Users:
        READ = "users.read"
        CREATE = "users.create"
        UPDATE = "users.update"
        DELETE = "users.delete"

    class Organizations:
        READ = "organizations.read"
        CREATE = "organizations.create"
        UPDATE = "organizations.update"
        DELETE = "organizations.delete"

    class Teams:
        READ = "teams.read"
        CREATE = "teams.create"
        UPDATE = "teams.update"
        DELETE = "teams.delete"

    class Devices:
        READ = "devices.read"
        CREATE = "devices.create"
        UPDATE = "devices.update"
        DELETE = "devices.delete"

    class Roles:
        READ = "roles.read"
        CREATE = "roles.create"
        UPDATE = "roles.update"
        DELETE = "roles.delete"

    class ApiKeys:
        READ = "apikeys.read"
        CREATE = "apikeys.create"
        UPDATE = "apikeys.update"
        DELETE = "apikeys.delete"


class ErrorCodes:
    """Standardized error codes returned in API error responses."""

    # Validation
    VALIDATION_FAILED = "VALIDATION_FAILED"

    # Resource
    NOT_FOUND = "NOT_FOUND"
    CONFLICT = "CONFLICT"

    # Authentication
    UNAUTHORIZED = "UNAUTHORIZED"
    INVALID_CREDENTIALS = "INVALID_CREDENTIALS"
    ACCOUNT_LOCKED = "ACCOUNT_LOCKED"
    ACCOUNT_DISABLED = "ACCOUNT_DISABLED"

    # Authorization
    FORBIDDEN = "FORBIDDEN"

    # MFA
    MFA_REQUIRED = "MFA_REQUIRED"
    MFA_INVALID = "MFA_INVALID"

    # Tokens
    TOKEN_EXPIRED = "TOKEN_EXPIRED"
    TOKEN_INVALID = "TOKEN_INVALID"

    # Rate limiting
    RATE_LIMIT_EXCEEDED = "RATE_LIMIT_EXCEEDED"

    # Server
    INTERNAL_ERROR = "INTERNAL_ERROR"
    SERVICE_UNAVAILABLE = "SERVICE_UNAVAILABLE"
