"""FastAPI router for the devices module."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from eaf.core.dependencies import AuthenticatedUser, DbSession, TenantDep, require_permission
from eaf.core.pagination import PagedResponse
from eaf.modules.devices.repository import DeviceRepository
from eaf.modules.devices.schemas import CreateDeviceRequest, DeviceResponse, UpdateDeviceRequest
from eaf.modules.devices.service import DeviceService
from eaf.shared.constants import Permissions
from eaf.shared.schemas import MessageResponse

router = APIRouter(prefix="/api/v1/devices", tags=["devices"])


def _get_service(session: DbSession) -> DeviceService:
    return DeviceService(DeviceRepository(session))


# ── List ──────────────────────────────────────────────────────────────────


@router.get("", response_model=PagedResponse[DeviceResponse])
async def list_devices(
    tenant: TenantDep,
    _user: AuthenticatedUser,
    service: DeviceService = Depends(_get_service),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    user_id: UUID | None = Query(default=None),
) -> PagedResponse[DeviceResponse]:
    """List devices within the current tenant organization."""
    items, total = await service.list(
        organization_id=tenant.organization_id,
        page=page,
        page_size=page_size,
        search=search,
        user_id=user_id,
    )
    dtos = [DeviceResponse.model_validate(d, from_attributes=True) for d in items]
    return PagedResponse[DeviceResponse].create(dtos, page, page_size, total)


# ── Get by ID ─────────────────────────────────────────────────────────────


@router.get("/{device_id}", response_model=DeviceResponse)
async def get_device(
    device_id: UUID,
    _user: AuthenticatedUser,
    service: DeviceService = Depends(_get_service),
) -> DeviceResponse:
    """Get a single device by ID."""
    device = await service.get_by_id(device_id)
    return DeviceResponse.model_validate(device, from_attributes=True)


# ── Create ────────────────────────────────────────────────────────────────


@router.post("", response_model=DeviceResponse, status_code=status.HTTP_201_CREATED)
async def create_device(
    body: CreateDeviceRequest,
    tenant: TenantDep,
    user: AuthenticatedUser = Depends(require_permission(Permissions.Devices.CREATE)),
    service: DeviceService = Depends(_get_service),
) -> DeviceResponse:
    """Register a new device for the current user."""
    device = await service.create(tenant.organization_id, body, user_id=user.user_id)
    return DeviceResponse.model_validate(device, from_attributes=True)


# ── Update ────────────────────────────────────────────────────────────────


@router.put("/{device_id}", response_model=DeviceResponse)
async def update_device(
    device_id: UUID,
    body: UpdateDeviceRequest,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Devices.UPDATE)),
    service: DeviceService = Depends(_get_service),
) -> DeviceResponse:
    """Update an existing device's information."""
    device = await service.update(device_id, body)
    return DeviceResponse.model_validate(device, from_attributes=True)


# ── Delete ────────────────────────────────────────────────────────────────


@router.delete("/{device_id}", response_model=MessageResponse)
async def delete_device(
    device_id: UUID,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Devices.DELETE)),
    service: DeviceService = Depends(_get_service),
) -> MessageResponse:
    """Soft-delete a device."""
    await service.delete(device_id)
    return MessageResponse(message="Device deleted successfully")


# ── Trust / Revoke ────────────────────────────────────────────────────────


@router.post("/{device_id}/trust", response_model=DeviceResponse)
async def trust_device(
    device_id: UUID,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Devices.UPDATE)),
    service: DeviceService = Depends(_get_service),
) -> DeviceResponse:
    """Mark a device as trusted."""
    device = await service.trust(device_id)
    return DeviceResponse.model_validate(device, from_attributes=True)


@router.post("/{device_id}/revoke", response_model=DeviceResponse)
async def revoke_device(
    device_id: UUID,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Devices.UPDATE)),
    service: DeviceService = Depends(_get_service),
) -> DeviceResponse:
    """Revoke trust from a device."""
    device = await service.revoke_trust(device_id)
    return DeviceResponse.model_validate(device, from_attributes=True)
