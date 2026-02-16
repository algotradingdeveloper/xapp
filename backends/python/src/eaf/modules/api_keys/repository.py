"""Data access layer for the api_keys module."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Sequence
from uuid import UUID

from sqlalchemy import Select, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from eaf.core.pagination import apply_pagination
from eaf.modules.api_keys.models import ApiKey


class ApiKeyRepository:
    """Encapsulates all database queries for API keys."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_by_id(self, key_id: UUID) -> ApiKey | None:
        stmt = select(ApiKey).where(ApiKey.id == key_id, ApiKey.is_deleted == False)  # noqa: E712
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_by_prefix(self, prefix: str) -> ApiKey | None:
        stmt = select(ApiKey).where(ApiKey.key_prefix == prefix, ApiKey.is_deleted == False)  # noqa: E712
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_by_hash(self, key_hash: str) -> ApiKey | None:
        stmt = select(ApiKey).where(ApiKey.key_hash == key_hash, ApiKey.is_deleted == False)  # noqa: E712
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def list(
        self,
        organization_id: UUID,
        page: int = 1,
        page_size: int = 20,
        search: str | None = None,
    ) -> tuple[Sequence[ApiKey], int]:
        stmt: Select = select(ApiKey).where(
            ApiKey.organization_id == organization_id,
            ApiKey.is_deleted == False,  # noqa: E712
        )
        if search:
            stmt = stmt.where(ApiKey.name.ilike(f"%{search}%"))
        stmt = stmt.order_by(ApiKey.created_at.desc())
        return await apply_pagination(self._session, stmt, page, page_size)

    async def list_by_user(
        self,
        organization_id: UUID,
        user_id: UUID,
        page: int = 1,
        page_size: int = 20,
        search: str | None = None,
    ) -> tuple[Sequence[ApiKey], int]:
        stmt: Select = select(ApiKey).where(
            ApiKey.organization_id == organization_id,
            ApiKey.user_id == user_id,
            ApiKey.is_deleted == False,  # noqa: E712
        )
        if search:
            stmt = stmt.where(ApiKey.name.ilike(f"%{search}%"))
        stmt = stmt.order_by(ApiKey.created_at.desc())
        return await apply_pagination(self._session, stmt, page, page_size)

    async def create(self, api_key: ApiKey) -> ApiKey:
        self._session.add(api_key)
        await self._session.flush()
        return api_key

    async def revoke(self, key_id: UUID) -> None:
        stmt = (
            update(ApiKey)
            .where(ApiKey.id == key_id)
            .values(is_active=False, updated_at=datetime.now(UTC))
        )
        await self._session.execute(stmt)

    async def soft_delete(self, key_id: UUID) -> None:
        now = datetime.now(UTC)
        stmt = (
            update(ApiKey)
            .where(ApiKey.id == key_id)
            .values(is_deleted=True, deleted_at=now, updated_at=now)
        )
        await self._session.execute(stmt)

    async def update_hash(self, key_id: UUID, key_prefix: str, key_hash: str) -> None:
        """Replace the key hash and prefix after regeneration."""
        stmt = (
            update(ApiKey)
            .where(ApiKey.id == key_id)
            .values(key_prefix=key_prefix, key_hash=key_hash, updated_at=datetime.now(UTC))
        )
        await self._session.execute(stmt)
