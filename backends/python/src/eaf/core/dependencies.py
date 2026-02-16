"""FastAPI dependency injection functions."""

from __future__ import annotations

from collections.abc import AsyncGenerator
from typing import Annotated
from uuid import UUID

from fastapi import Depends, Header, Request
from sqlalchemy.ext.asyncio import AsyncSession

from eaf.core.config import Settings, get_settings
from eaf.core.exceptions import ForbiddenError, UnauthorizedError
from eaf.core.security import decode_token, extract_bearer_token


# ── Settings ──────────────────────────────────────────────────────────────

SettingsDep = Annotated[Settings, Depends(get_settings)]


# ── Database session ──────────────────────────────────────────────────────


async def get_db(request: Request) -> AsyncGenerator[AsyncSession, None]:
    """Yield an async SQLAlchemy session from the application-scoped Database."""
    database = request.app.state.database
    async with database.session() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


DbSession = Annotated[AsyncSession, Depends(get_db)]


# ── Current user ──────────────────────────────────────────────────────────


class CurrentUser:
    """Holds identity information extracted from a validated JWT."""

    __slots__ = ("user_id", "organization_id", "is_super_admin", "claims")

    def __init__(
        self,
        user_id: UUID,
        organization_id: UUID,
        is_super_admin: bool,
        claims: dict,
    ) -> None:
        self.user_id = user_id
        self.organization_id = organization_id
        self.is_super_admin = is_super_admin
        self.claims = claims


async def get_current_user(
    request: Request,
    settings: SettingsDep,
) -> CurrentUser:
    """Validate the ``Authorization: Bearer <token>`` header and return a CurrentUser."""
    auth_header = request.headers.get("Authorization")
    token = extract_bearer_token(auth_header)
    payload = decode_token(token, settings=settings, expected_type="access")

    user_id = UUID(payload["sub"])
    organization_id = UUID(payload["org"])
    is_super_admin = payload.get("super_admin", False)

    return CurrentUser(
        user_id=user_id,
        organization_id=organization_id,
        is_super_admin=is_super_admin,
        claims=payload,
    )


AuthenticatedUser = Annotated[CurrentUser, Depends(get_current_user)]


# ── Optional auth (for public + auth endpoints) ──────────────────────────


async def get_optional_user(
    request: Request,
    settings: SettingsDep,
) -> CurrentUser | None:
    """Return a CurrentUser if a valid token is present, else ``None``."""
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        return None
    try:
        return await get_current_user(request, settings)
    except (UnauthorizedError, Exception):
        return None


OptionalUser = Annotated[CurrentUser | None, Depends(get_optional_user)]


# ── Tenant context ────────────────────────────────────────────────────────


class TenantContext:
    """Resolved tenant information for the current request."""

    __slots__ = ("organization_id",)

    def __init__(self, organization_id: UUID) -> None:
        self.organization_id = organization_id


async def get_tenant(
    user: AuthenticatedUser,
    x_tenant_id: str | None = Header(default=None, alias="X-Tenant-Id"),
) -> TenantContext:
    """Resolve the tenant for the current request.

    Super-admins may specify an explicit ``X-Tenant-Id`` header to act on
    behalf of another organization; regular users always operate within
    their own organization.
    """
    if x_tenant_id and user.is_super_admin:
        return TenantContext(organization_id=UUID(x_tenant_id))
    return TenantContext(organization_id=user.organization_id)


TenantDep = Annotated[TenantContext, Depends(get_tenant)]


# ── Permission guard ─────────────────────────────────────────────────────


def require_permission(permission: str):
    """Return a dependency that checks the current user has the given permission.

    Super-admins bypass all permission checks.
    """

    async def _check(user: AuthenticatedUser) -> CurrentUser:
        if user.is_super_admin:
            return user
        user_permissions: list[str] = user.claims.get("permissions", [])
        if permission not in user_permissions:
            raise ForbiddenError(f"Missing required permission: {permission}")
        return user

    return _check


def require_super_admin():
    """Return a dependency that ensures the current user is a super-admin."""

    async def _check(user: AuthenticatedUser) -> CurrentUser:
        if not user.is_super_admin:
            raise ForbiddenError("Super-admin access required")
        return user

    return _check
