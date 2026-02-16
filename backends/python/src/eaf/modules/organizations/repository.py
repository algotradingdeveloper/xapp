"""Data access layer for the organizations module."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Sequence
from uuid import UUID

from sqlalchemy import Select, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from eaf.core.pagination import apply_pagination
from eaf.modules.organizations.models import Organization


class OrganizationRepository:
    """Encapsulates all database queries for organizations."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_by_id(self, org_id: UUID) -> Organization | None:
        stmt = select(Organization).where(Organization.id == org_id, Organization.is_deleted == False)  # noqa: E712
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_by_slug(self, slug: str) -> Organization | None:
        stmt = select(Organization).where(Organization.slug == slug, Organization.is_deleted == False)  # noqa: E712
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def list(
        self,
        page: int = 1,
        page_size: int = 20,
        search: str | None = None,
    ) -> tuple[Sequence[Organization], int]:
        stmt: Select = select(Organization).where(Organization.is_deleted == False)  # noqa: E712
        if search:
            pattern = f"%{search}%"
            stmt = stmt.where(Organization.name.ilike(pattern) | Organization.slug.ilike(pattern))
        stmt = stmt.order_by(Organization.created_at.desc())
        return await apply_pagination(self._session, stmt, page, page_size)

    async def create(self, org: Organization) -> Organization:
        self._session.add(org)
        await self._session.flush()
        return org

    async def update(self, org_id: UUID, values: dict) -> Organization | None:
        values["updated_at"] = datetime.now(UTC)
        stmt = (
            update(Organization)
            .where(Organization.id == org_id, Organization.is_deleted == False)  # noqa: E712
            .values(**values)
            .returning(Organization)
        )
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def soft_delete(self, org_id: UUID) -> None:
        now = datetime.now(UTC)
        stmt = (
            update(Organization)
            .where(Organization.id == org_id)
            .values(is_deleted=True, deleted_at=now, updated_at=now)
        )
        await self._session.execute(stmt)
