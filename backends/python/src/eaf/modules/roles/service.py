"""Business logic for the roles module."""

from __future__ import annotations

from typing import Sequence
from uuid import UUID

import structlog

from eaf.core.exceptions import ConflictError, ForbiddenError, NotFoundError
from eaf.modules.roles.models import Role
from eaf.modules.roles.repository import RoleRepository
from eaf.modules.roles.schemas import CreateRoleRequest, PermissionResponse, RoleResponse, UpdateRoleRequest

logger = structlog.get_logger(__name__)


class RoleService:
    """Manages role CRUD and permission assignments."""

    def __init__(self, repo: RoleRepository) -> None:
        self._repo = repo

    async def get_by_id(self, role_id: UUID) -> RoleResponse:
        role = await self._repo.get_by_id(role_id)
        if not role:
            raise NotFoundError(resource="Role")
        permissions = await self._repo.get_role_permissions(role_id)
        perm_dtos = [PermissionResponse.model_validate(p, from_attributes=True) for p in permissions]
        resp = RoleResponse.model_validate(role, from_attributes=True)
        resp.permissions = perm_dtos
        return resp

    async def list(
        self,
        organization_id: UUID | None = None,
        page: int = 1,
        page_size: int = 20,
        search: str | None = None,
    ) -> tuple[Sequence[RoleResponse], int]:
        items, total = await self._repo.list(
            organization_id=organization_id,
            page=page,
            page_size=page_size,
            search=search,
        )
        responses: list[RoleResponse] = []
        for role in items:
            perms = await self._repo.get_role_permissions(role.id)
            perm_dtos = [PermissionResponse.model_validate(p, from_attributes=True) for p in perms]
            resp = RoleResponse.model_validate(role, from_attributes=True)
            resp.permissions = perm_dtos
            responses.append(resp)
        return responses, total

    async def create(self, organization_id: UUID, request: CreateRoleRequest) -> RoleResponse:
        existing = await self._repo.get_by_name(request.name, organization_id)
        if existing:
            raise ConflictError("A role with this name already exists in the organization")

        role = Role(
            organization_id=organization_id,
            name=request.name,
            display_name=request.display_name,
            is_system=False,
        )
        role = await self._repo.create(role)
        resp = RoleResponse.model_validate(role, from_attributes=True)
        resp.permissions = []
        return resp

    async def update(self, role_id: UUID, request: UpdateRoleRequest) -> RoleResponse:
        existing = await self._repo.get_by_id(role_id)
        if not existing:
            raise NotFoundError(resource="Role")
        if existing.is_system:
            raise ForbiddenError("System roles cannot be modified")

        values = request.model_dump(exclude_unset=True, exclude_none=True)
        if not values:
            return await self.get_by_id(role_id)

        updated = await self._repo.update(role_id, values)
        if not updated:
            raise NotFoundError(resource="Role")
        return await self.get_by_id(role_id)

    async def delete(self, role_id: UUID) -> None:
        existing = await self._repo.get_by_id(role_id)
        if not existing:
            raise NotFoundError(resource="Role")
        if existing.is_system:
            raise ForbiddenError("System roles cannot be deleted")
        await self._repo.delete(role_id)

    # ── Permission management ─────────────────────────────────────────

    async def assign_permission(self, role_id: UUID, permission_id: UUID) -> None:
        role = await self._repo.get_by_id(role_id)
        if not role:
            raise NotFoundError(resource="Role")

        permission = await self._repo.get_permission_by_id(permission_id)
        if not permission:
            raise NotFoundError(resource="Permission")

        existing = await self._repo.get_role_permission(role_id, permission_id)
        if existing:
            raise ConflictError("Permission is already assigned to this role")

        await self._repo.assign_permission(role_id, permission_id)

    async def remove_permission(self, role_id: UUID, permission_id: UUID) -> None:
        role = await self._repo.get_by_id(role_id)
        if not role:
            raise NotFoundError(resource="Role")

        existing = await self._repo.get_role_permission(role_id, permission_id)
        if not existing:
            raise NotFoundError(resource="RolePermission")

        await self._repo.remove_permission(role_id, permission_id)

    async def list_permissions(
        self,
        module: str | None = None,
        page: int = 1,
        page_size: int = 100,
    ) -> tuple[Sequence[PermissionResponse], int]:
        items, total = await self._repo.list_permissions(module=module, page=page, page_size=page_size)
        return [PermissionResponse.model_validate(p, from_attributes=True) for p in items], total
