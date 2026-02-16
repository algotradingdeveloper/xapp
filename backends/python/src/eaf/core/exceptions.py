"""Custom exception classes for the EAF API."""

from __future__ import annotations


class EafException(Exception):
    """Base exception for all EAF application errors."""

    def __init__(self, message: str, code: str = "INTERNAL_ERROR") -> None:
        super().__init__(message)
        self.message = message
        self.code = code


class NotFoundError(EafException):
    """Raised when a requested resource does not exist."""

    def __init__(self, message: str = "Resource not found", resource: str | None = None) -> None:
        detail = f"{resource} not found" if resource else message
        super().__init__(detail, code="NOT_FOUND")
        self.resource = resource


class ConflictError(EafException):
    """Raised when an operation violates a uniqueness constraint."""

    def __init__(self, message: str = "Resource already exists") -> None:
        super().__init__(message, code="CONFLICT")


class UnauthorizedError(EafException):
    """Raised when authentication is missing or invalid."""

    def __init__(self, message: str = "Authentication required") -> None:
        super().__init__(message, code="UNAUTHORIZED")


class ForbiddenError(EafException):
    """Raised when the authenticated user lacks permission for the action."""

    def __init__(self, message: str = "Insufficient permissions") -> None:
        super().__init__(message, code="FORBIDDEN")


class ValidationError(EafException):
    """Raised when request data fails business-rule validation."""

    def __init__(self, message: str = "Validation failed", details: list[dict[str, str]] | None = None) -> None:
        super().__init__(message, code="VALIDATION_FAILED")
        self.details = details or []


class AccountLockedError(EafException):
    """Raised when a user account is locked after too many failed attempts."""

    def __init__(self, message: str = "Account locked due to too many failed attempts") -> None:
        super().__init__(message, code="ACCOUNT_LOCKED")


class AccountDisabledError(EafException):
    """Raised when a user account has been disabled by an administrator."""

    def __init__(self, message: str = "Account has been disabled") -> None:
        super().__init__(message, code="ACCOUNT_DISABLED")


class MfaRequiredError(EafException):
    """Raised when MFA verification is needed to complete login."""

    def __init__(self, mfa_token: str, message: str = "MFA verification required") -> None:
        super().__init__(message, code="MFA_REQUIRED")
        self.mfa_token = mfa_token


class InvalidCredentialsError(EafException):
    """Raised when login credentials are invalid."""

    def __init__(self, message: str = "Invalid email or password") -> None:
        super().__init__(message, code="INVALID_CREDENTIALS")


class TokenExpiredError(EafException):
    """Raised when a token has expired."""

    def __init__(self, message: str = "Token has expired") -> None:
        super().__init__(message, code="TOKEN_EXPIRED")


class TokenInvalidError(EafException):
    """Raised when a token is malformed or revoked."""

    def __init__(self, message: str = "Token is invalid") -> None:
        super().__init__(message, code="TOKEN_INVALID")
