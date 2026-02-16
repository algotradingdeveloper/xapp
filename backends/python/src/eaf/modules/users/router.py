"""FastAPI router for the users module."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from eaf.core.dependencies import AuthenticatedUser, DbSession, TenantDep, require_permission
from eaf.core.pagination import PagedResponse
from eaf.modules.users.repository import UserRepository
from eaf.modules.users.schemas import AssignRoleRequest, CreateUserRequest, UpdateUserRequest, UserResponse
from eaf.modules.users.service import UserService
from eaf.shared.constants import Permissions
from eaf.shared.schemas import MessageResponse

router = APIRouter(prefix="/api/v1/users", tags=["users"])


def _get_service(session: DbSession) -> UserService:
    return UserService(UserRepository(session), session)


# ── List ──────────────────────────────────────────────────────────────────


@router.get("", response_model=PagedResponse[UserResponse])
async def list_users(
    tenant: TenantDep,
    _user: AuthenticatedUser,
    service: UserService = Depends(_get_service),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
) -> PagedResponse[UserResponse]:
    """List users within the current tenant organization."""
    items, total = await service.list(
        organization_id=tenant.organization_id,
        page=page,
        page_size=page_size,
        search=search,
    )
    dtos = [UserResponse.model_validate(u, from_attributes=True) for u in items]
    return PagedResponse[UserResponse].create(dtos, page, page_size, total)


# ── Get by ID ─────────────────────────────────────────────────────────────


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(
    user_id: UUID,
    _user: AuthenticatedUser,
    service: UserService = Depends(_get_service),
) -> UserResponse:
    """Get a single user by ID."""
    user = await service.get_by_id(user_id)
    return UserResponse.model_validate(user, from_attributes=True)


# ── Create ────────────────────────────────────────────────────────────────


@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def create_user(
    body: CreateUserRequest,
    tenant: TenantDep,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Users.CREATE)),
    service: UserService = Depends(_get_service),
) -> UserResponse:
    """Create a new user within the current organization."""
    user = await service.create(tenant.organization_id, body)
    return UserResponse.model_validate(user, from_attributes=True)


# ── Update ────────────────────────────────────────────────────────────────


@router.put("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: UUID,
    body: UpdateUserRequest,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Users.UPDATE)),
    service: UserService = Depends(_get_service),
) -> UserResponse:
    """Update an existing user's profile information."""
    user = await service.update(user_id, body)
    return UserResponse.model_validate(user, from_attributes=True)


# ── Delete ────────────────────────────────────────────────────────────────


@router.delete("/{user_id}", response_model=MessageResponse)
async def delete_user(
    user_id: UUID,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Users.DELETE)),
    service: UserService = Depends(_get_service),
) -> MessageResponse:
    """Soft-delete a user."""
    await service.delete(user_id)
    return MessageResponse(message="User deleted successfully")


# ── Activate / Deactivate ─────────────────────────────────────────────────


@router.post("/{user_id}/activate", response_model=UserResponse)
async def activate_user(
    user_id: UUID,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Users.UPDATE)),
    service: UserService = Depends(_get_service),
) -> UserResponse:
    """Activate a deactivated user."""
    user = await service.activate(user_id)
    return UserResponse.model_validate(user, from_attributes=True)


@router.post("/{user_id}/deactivate", response_model=UserResponse)
async def deactivate_user(
    user_id: UUID,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Users.UPDATE)),
    service: UserService = Depends(_get_service),
) -> UserResponse:
    """Deactivate an active user."""
    user = await service.deactivate(user_id)
    return UserResponse.model_validate(user, from_attributes=True)


# ── Role management ──────────────────────────────────────────────────────


@router.post("/{user_id}/roles", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
async def assign_role(
    user_id: UUID,
    body: AssignRoleRequest,
    tenant: TenantDep,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Users.UPDATE)),
    service: UserService = Depends(_get_service),
) -> MessageResponse:
    """Assign a role to a user within the current organization."""
    await service.assign_role(user_id, body.role_id, tenant.organization_id)
    return MessageResponse(message="Role assigned successfully")


@router.delete("/{user_id}/roles/{role_id}", response_model=MessageResponse)
async def remove_role(
    user_id: UUID,
    role_id: UUID,
    tenant: TenantDep,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Users.UPDATE)),
    service: UserService = Depends(_get_service),
) -> MessageResponse:
    """Remove a role from a user."""
    await service.remove_role(user_id, role_id, tenant.organization_id)
    return MessageResponse(message="Role removed successfully")
