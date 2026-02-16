"""JWT creation/validation, password hashing, and API key authentication."""

from __future__ import annotations

import hashlib
import secrets
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

from jose import JWTError, jwt
from passlib.context import CryptContext

from eaf.core.config import Settings
from eaf.core.exceptions import TokenExpiredError, TokenInvalidError, UnauthorizedError

# ── Password hashing ──────────────────────────────────────────────────────

_pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    """Hash a plaintext password using bcrypt."""
    return _pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against its bcrypt hash."""
    return _pwd_context.verify(plain_password, hashed_password)


# ── JWT ───────────────────────────────────────────────────────────────────


def create_access_token(
    user_id: UUID,
    organization_id: UUID,
    *,
    settings: Settings,
    is_super_admin: bool = False,
    extra_claims: dict[str, Any] | None = None,
) -> str:
    """Create a signed JWT access token."""
    now = datetime.now(UTC)
    payload: dict[str, Any] = {
        "sub": str(user_id),
        "org": str(organization_id),
        "iss": settings.jwt_issuer,
        "aud": settings.jwt_audience,
        "iat": now,
        "exp": now + timedelta(minutes=settings.jwt_access_token_expire_minutes),
        "type": "access",
        "super_admin": is_super_admin,
    }
    if extra_claims:
        payload.update(extra_claims)
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def create_refresh_token(
    user_id: UUID,
    *,
    settings: Settings,
) -> tuple[str, str, datetime]:
    """Create a refresh token and return ``(raw_token, token_hash, expires_at)``."""
    raw = secrets.token_urlsafe(64)
    token_hash = hashlib.sha256(raw.encode()).hexdigest()
    expires_at = datetime.now(UTC) + timedelta(days=settings.jwt_refresh_token_expire_days)
    return raw, token_hash, expires_at


def create_mfa_token(user_id: UUID, *, settings: Settings) -> str:
    """Create a short-lived token used to complete MFA verification."""
    now = datetime.now(UTC)
    payload: dict[str, Any] = {
        "sub": str(user_id),
        "iss": settings.jwt_issuer,
        "aud": settings.jwt_audience,
        "iat": now,
        "exp": now + timedelta(minutes=5),
        "type": "mfa",
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_token(token: str, *, settings: Settings, expected_type: str = "access") -> dict[str, Any]:
    """Decode and validate a JWT token.

    Raises:
        TokenExpiredError: If the token has expired.
        TokenInvalidError: If the token is malformed or has a wrong type.
    """
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
            audience=settings.jwt_audience,
            issuer=settings.jwt_issuer,
        )
    except JWTError as exc:
        error_msg = str(exc).lower()
        if "expired" in error_msg:
            raise TokenExpiredError() from exc
        raise TokenInvalidError() from exc

    if payload.get("type") != expected_type:
        raise TokenInvalidError(f"Expected token type '{expected_type}', got '{payload.get('type')}'")

    return payload


# ── API key helpers ───────────────────────────────────────────────────────


def generate_api_key(*, settings: Settings) -> tuple[str, str, str]:
    """Generate an API key and return ``(full_key, key_prefix, key_hash)``.

    The full key is ``{prefix}{random_part}``.  Only the prefix and hash are
    stored; the full key is returned once to the caller.
    """
    random_part = secrets.token_urlsafe(settings.api_key_length)
    full_key = f"{settings.api_key_prefix}{random_part}"
    key_prefix = full_key[: len(settings.api_key_prefix) + 8]
    key_hash = hashlib.sha256(full_key.encode()).hexdigest()
    return full_key, key_prefix, key_hash


def verify_api_key(raw_key: str, key_hash: str) -> bool:
    """Check whether a raw API key matches its stored hash."""
    return hashlib.sha256(raw_key.encode()).hexdigest() == key_hash


# ── Dependency helpers ────────────────────────────────────────────────────


def extract_bearer_token(authorization: str | None) -> str:
    """Extract a Bearer token from an ``Authorization`` header value.

    Raises:
        UnauthorizedError: If the header is missing or malformed.
    """
    if not authorization or not authorization.startswith("Bearer "):
        raise UnauthorizedError("Missing or invalid Authorization header")
    return authorization[7:]
