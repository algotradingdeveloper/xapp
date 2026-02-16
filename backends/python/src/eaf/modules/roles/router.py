"""FastAPI router for the roles module."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from eaf.core.dependencies import AuthenticatedUser, DbSession, TenantDep, require_permission
from eaf.core.pagination import PagedResponse
from eaf.modules.roles.repository import RoleRepository
from eaf.modules.roles.schemas import (
    AssignPermissionRequest,
    CreateRoleRequest,
    PermissionResponse,
    RoleResponse,
    UpdateRoleRequest,
)
from eaf.modules.roles.service import RoleService
from eaf.shared.constants import Permissions
from eaf.shared.schemas import MessageResponse

router = APIRouter(prefix="/api/v1/roles", tags=["roles"])
permissions_router = APIRouter(prefix="/api/v1/permissions", tags=["permissions"])


def _get_service(session: DbSession) -> RoleService:
    return RoleService(RoleRepository(session))


# ── List ──────────────────────────────────────────────────────────────────


@router.get("", response_model=PagedResponse[RoleResponse])
async def list_roles(
    tenant: TenantDep,
    _user: AuthenticatedUser,
    service: RoleService = Depends(_get_service),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
) -> PagedResponse[RoleResponse]:
    """List roles visible to the current organization (includes system roles)."""
    items, total = await service.list(
        organization_id=tenant.organization_id,
        page=page,
        page_size=page_size,
        search=search,
    )
    return PagedResponse[RoleResponse].create(items, page, page_size, total)


# ── Get by ID ─────────────────────────────────────────────────────────────


@router.get("/{role_id}", response_model=RoleResponse)
async def get_role(
    role_id: UUID,
    _user: AuthenticatedUser,
    service: RoleService = Depends(_get_service),
) -> RoleResponse:
    """Get a single role by ID, including its permissions."""
    return await service.get_by_id(role_id)


# ── Create ────────────────────────────────────────────────────────────────


@router.post("", response_model=RoleResponse, status_code=status.HTTP_201_CREATED)
async def create_role(
    body: CreateRoleRequest,
    tenant: TenantDep,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Roles.CREATE)),
    service: RoleService = Depends(_get_service),
) -> RoleResponse:
    """Create a new custom role within the current organization."""
    return await service.create(tenant.organization_id, body)


# ── Update ────────────────────────────────────────────────────────────────


@router.put("/{role_id}", response_model=RoleResponse)
async def update_role(
    role_id: UUID,
    body: UpdateRoleRequest,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Roles.UPDATE)),
    service: RoleService = Depends(_get_service),
) -> RoleResponse:
    """Update an existing role (system roles cannot be modified)."""
    return await service.update(role_id, body)


# ── Delete ────────────────────────────────────────────────────────────────


@router.delete("/{role_id}", response_model=MessageResponse)
async def delete_role(
    role_id: UUID,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Roles.DELETE)),
    service: RoleService = Depends(_get_service),
) -> MessageResponse:
    """Delete a custom role (system roles cannot be deleted)."""
    await service.delete(role_id)
    return MessageResponse(message="Role deleted successfully")


# ── Permission management ────────────────────────────────────────────────


@router.post("/{role_id}/permissions", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
async def assign_permission(
    role_id: UUID,
    body: AssignPermissionRequest,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Roles.UPDATE)),
    service: RoleService = Depends(_get_service),
) -> MessageResponse:
    """Assign a permission to a role."""
    await service.assign_permission(role_id, body.permission_id)
    return MessageResponse(message="Permission assigned successfully")


@router.delete("/{role_id}/permissions/{permission_id}", response_model=MessageResponse)
async def remove_permission(
    role_id: UUID,
    permission_id: UUID,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Roles.UPDATE)),
    service: RoleService = Depends(_get_service),
) -> MessageResponse:
    """Remove a permission from a role."""
    await service.remove_permission(role_id, permission_id)
    return MessageResponse(message="Permission removed successfully")


# ── List all permissions ──────────────────────────────────────────────────


@router.get("/permissions/all", response_model=PagedResponse[PermissionResponse])
async def list_permissions(
    _user: AuthenticatedUser,
    service: RoleService = Depends(_get_service),
    module: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=100, ge=1, le=500),
) -> PagedResponse[PermissionResponse]:
    """List all available permissions, optionally filtered by module."""
    items, total = await service.list_permissions(module=module, page=page, page_size=page_size)
    return PagedResponse[PermissionResponse].create(items, page, page_size, total)


# ── Standalone permissions endpoint ──────────────────────────────────────


@permissions_router.get("", response_model=PagedResponse[PermissionResponse])
async def list_all_permissions(
    _user: AuthenticatedUser,
    service: RoleService = Depends(_get_service),
    module: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=100, ge=1, le=500),
) -> PagedResponse[PermissionResponse]:
    """List all system permissions, optionally filtered by module."""
    items, total = await service.list_permissions(module=module, page=page, page_size=page_size)
    return PagedResponse[PermissionResponse].create(items, page, page_size, total)
