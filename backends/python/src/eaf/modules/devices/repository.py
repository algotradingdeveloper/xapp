"""Data access layer for the devices module."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Sequence
from uuid import UUID

from sqlalchemy import Select, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from eaf.core.pagination import apply_pagination
from eaf.modules.devices.models import Device


class DeviceRepository:
    """Encapsulates all database queries for devices."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_by_id(self, device_id: UUID) -> Device | None:
        stmt = select(Device).where(Device.id == device_id, Device.is_deleted == False)  # noqa: E712
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_by_identifier(self, device_identifier: str, organization_id: UUID) -> Device | None:
        stmt = select(Device).where(
            Device.device_identifier == device_identifier,
            Device.organization_id == organization_id,
            Device.is_deleted == False,  # noqa: E712
        )
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def list(
        self,
        organization_id: UUID,
        page: int = 1,
        page_size: int = 20,
        search: str | None = None,
        user_id: UUID | None = None,
    ) -> tuple[Sequence[Device], int]:
        stmt: Select = select(Device).where(
            Device.organization_id == organization_id,
            Device.is_deleted == False,  # noqa: E712
        )
        if user_id:
            stmt = stmt.where(Device.user_id == user_id)
        if search:
            pattern = f"%{search}%"
            stmt = stmt.where(Device.name.ilike(pattern) | Device.device_identifier.ilike(pattern))
        stmt = stmt.order_by(Device.created_at.desc())
        return await apply_pagination(self._session, stmt, page, page_size)

    async def create(self, device: Device) -> Device:
        self._session.add(device)
        await self._session.flush()
        return device

    async def update(self, device_id: UUID, values: dict) -> Device | None:
        values["updated_at"] = datetime.now(UTC)
        stmt = (
            update(Device)
            .where(Device.id == device_id, Device.is_deleted == False)  # noqa: E712
            .values(**values)
            .returning(Device)
        )
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def soft_delete(self, device_id: UUID) -> None:
        now = datetime.now(UTC)
        stmt = update(Device).where(Device.id == device_id).values(is_deleted=True, deleted_at=now, updated_at=now)
        await self._session.execute(stmt)

    async def trust(self, device_id: UUID) -> None:
        stmt = update(Device).where(Device.id == device_id).values(is_trusted=True, updated_at=datetime.now(UTC))
        await self._session.execute(stmt)

    async def revoke_trust(self, device_id: UUID) -> None:
        stmt = update(Device).where(Device.id == device_id).values(is_trusted=False, updated_at=datetime.now(UTC))
        await self._session.execute(stmt)

    async def update_last_seen(self, device_id: UUID) -> None:
        stmt = update(Device).where(Device.id == device_id).values(last_seen_at=datetime.now(UTC))
        await self._session.execute(stmt)
