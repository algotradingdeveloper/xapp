"""Business logic for the devices module."""

from __future__ import annotations

import json
from typing import Sequence
from uuid import UUID

import structlog

from eaf.core.exceptions import ConflictError, NotFoundError
from eaf.modules.devices.models import Device
from eaf.modules.devices.repository import DeviceRepository
from eaf.modules.devices.schemas import CreateDeviceRequest, UpdateDeviceRequest

logger = structlog.get_logger(__name__)


class DeviceService:
    """Manages device CRUD, trust, and revocation."""

    def __init__(self, repo: DeviceRepository) -> None:
        self._repo = repo

    async def get_by_id(self, device_id: UUID) -> Device:
        device = await self._repo.get_by_id(device_id)
        if not device:
            raise NotFoundError(resource="Device")
        return device

    async def list(
        self,
        organization_id: UUID,
        page: int = 1,
        page_size: int = 20,
        search: str | None = None,
        user_id: UUID | None = None,
    ) -> tuple[Sequence[Device], int]:
        return await self._repo.list(
            organization_id=organization_id,
            page=page,
            page_size=page_size,
            search=search,
            user_id=user_id,
        )

    async def create(
        self,
        organization_id: UUID,
        request: CreateDeviceRequest,
        user_id: UUID | None = None,
    ) -> Device:
        existing = await self._repo.get_by_identifier(request.device_identifier, organization_id)
        if existing:
            raise ConflictError("A device with this identifier already exists in the organization")

        device = Device(
            organization_id=organization_id,
            user_id=user_id,
            name=request.name,
            device_type=request.device_type,
            platform=request.platform,
            device_identifier=request.device_identifier,
            metadata_json=json.dumps(request.metadata) if request.metadata else None,
        )
        return await self._repo.create(device)

    async def update(self, device_id: UUID, request: UpdateDeviceRequest) -> Device:
        existing = await self._repo.get_by_id(device_id)
        if not existing:
            raise NotFoundError(resource="Device")

        values: dict = {}
        if request.name is not None:
            values["name"] = request.name
        if request.metadata is not None:
            values["metadata_json"] = json.dumps(request.metadata)

        if not values:
            return existing

        updated = await self._repo.update(device_id, values)
        if not updated:
            raise NotFoundError(resource="Device")
        return updated

    async def delete(self, device_id: UUID) -> None:
        existing = await self._repo.get_by_id(device_id)
        if not existing:
            raise NotFoundError(resource="Device")
        await self._repo.soft_delete(device_id)

    async def trust(self, device_id: UUID) -> Device:
        existing = await self._repo.get_by_id(device_id)
        if not existing:
            raise NotFoundError(resource="Device")
        await self._repo.trust(device_id)
        return await self.get_by_id(device_id)

    async def revoke_trust(self, device_id: UUID) -> Device:
        existing = await self._repo.get_by_id(device_id)
        if not existing:
            raise NotFoundError(resource="Device")
        await self._repo.revoke_trust(device_id)
        return await self.get_by_id(device_id)
