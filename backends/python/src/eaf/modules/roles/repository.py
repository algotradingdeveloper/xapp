"""Data access layer for the roles module."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Sequence
from uuid import UUID

from sqlalchemy import Select, delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from eaf.core.pagination import apply_pagination
from eaf.modules.roles.models import Permission, Role, RolePermission


class RoleRepository:
    """Encapsulates all database queries for roles and permissions."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    # ── Roles ─────────────────────────────────────────────────────────

    async def get_by_id(self, role_id: UUID) -> Role | None:
        stmt = select(Role).where(Role.id == role_id)
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_by_name(self, name: str, organization_id: UUID | None = None) -> Role | None:
        stmt = select(Role).where(Role.name == name)
        if organization_id:
            stmt = stmt.where(Role.organization_id == organization_id)
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def list(
        self,
        organization_id: UUID | None = None,
        page: int = 1,
        page_size: int = 20,
        search: str | None = None,
    ) -> tuple[Sequence[Role], int]:
        stmt: Select = select(Role)
        if organization_id:
            # Show both org-specific and system roles
            stmt = stmt.where((Role.organization_id == organization_id) | (Role.organization_id == None))  # noqa: E711
        if search:
            pattern = f"%{search}%"
            stmt = stmt.where(Role.name.ilike(pattern) | Role.display_name.ilike(pattern))
        stmt = stmt.order_by(Role.created_at.desc())
        return await apply_pagination(self._session, stmt, page, page_size)

    async def create(self, role: Role) -> Role:
        self._session.add(role)
        await self._session.flush()
        return role

    async def update(self, role_id: UUID, values: dict) -> Role | None:
        values["updated_at"] = datetime.now(UTC)
        stmt = update(Role).where(Role.id == role_id).values(**values).returning(Role)
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def delete(self, role_id: UUID) -> None:
        # Remove all role-permission associations first
        await self._session.execute(delete(RolePermission).where(RolePermission.role_id == role_id))
        await self._session.execute(delete(Role).where(Role.id == role_id))

    # ── Permissions ───────────────────────────────────────────────────

    async def get_permission_by_id(self, permission_id: UUID) -> Permission | None:
        stmt = select(Permission).where(Permission.id == permission_id)
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_role_permissions(self, role_id: UUID) -> Sequence[Permission]:
        stmt = (
            select(Permission)
            .join(RolePermission, RolePermission.permission_id == Permission.id)
            .where(RolePermission.role_id == role_id)
        )
        result = await self._session.execute(stmt)
        return result.scalars().all()

    async def assign_permission(self, role_id: UUID, permission_id: UUID) -> RolePermission:
        rp = RolePermission(role_id=role_id, permission_id=permission_id)
        self._session.add(rp)
        await self._session.flush()
        return rp

    async def get_role_permission(self, role_id: UUID, permission_id: UUID) -> RolePermission | None:
        stmt = select(RolePermission).where(
            RolePermission.role_id == role_id,
            RolePermission.permission_id == permission_id,
        )
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def remove_permission(self, role_id: UUID, permission_id: UUID) -> None:
        stmt = delete(RolePermission).where(
            RolePermission.role_id == role_id,
            RolePermission.permission_id == permission_id,
        )
        await self._session.execute(stmt)

    async def list_permissions(
        self,
        module: str | None = None,
        page: int = 1,
        page_size: int = 100,
    ) -> tuple[Sequence[Permission], int]:
        stmt: Select = select(Permission)
        if module:
            stmt = stmt.where(Permission.module == module)
        stmt = stmt.order_by(Permission.module, Permission.name)
        return await apply_pagination(self._session, stmt, page, page_size)
