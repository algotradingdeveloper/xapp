"""Pydantic request/response schemas for the roles module."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class CreateRoleRequest(BaseModel):
    """Request to create a new custom role."""

    name: str = Field(min_length=2, max_length=100, pattern=r"^[a-zA-Z0-9_-]+$")
    display_name: str = Field(min_length=2, max_length=200)


class UpdateRoleRequest(BaseModel):
    """Request to update an existing role."""

    name: str | None = Field(default=None, min_length=2, max_length=100, pattern=r"^[a-zA-Z0-9_-]+$")
    display_name: str | None = Field(default=None, min_length=2, max_length=200)


class AssignPermissionRequest(BaseModel):
    """Request to assign a permission to a role."""

    permission_id: UUID


class PermissionResponse(BaseModel):
    """Permission response DTO."""

    model_config = {"from_attributes": True}

    id: UUID
    name: str
    display_name: str
    module: str
    is_system: bool


class RoleResponse(BaseModel):
    """Role response DTO."""

    model_config = {"from_attributes": True}

    id: UUID
    organization_id: UUID | None = None
    name: str
    display_name: str
    is_system: bool
    permissions: list[PermissionResponse] | None = None
    created_at: datetime
