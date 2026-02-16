"""Pydantic request/response schemas for the users module."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


class CreateUserRequest(BaseModel):
    """Request to create a new user within an organization."""

    email: EmailStr
    username: str = Field(min_length=3, max_length=100)
    password: str = Field(min_length=8, max_length=128)
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)


class UpdateUserRequest(BaseModel):
    """Request to update an existing user's profile information."""

    username: str | None = Field(default=None, min_length=3, max_length=100)
    first_name: str | None = Field(default=None, min_length=1, max_length=100)
    last_name: str | None = Field(default=None, min_length=1, max_length=100)
    email: EmailStr | None = None


class AssignRoleRequest(BaseModel):
    """Request to assign a role to a user."""

    role_id: UUID


class UserResponse(BaseModel):
    """User response DTO."""

    model_config = {"from_attributes": True}

    id: UUID
    organization_id: UUID
    username: str
    email: str
    first_name: str
    last_name: str
    is_active: bool
    is_super_admin: bool
    mfa_enabled: bool
    email_verified: bool
    created_at: datetime
    updated_at: datetime | None = None
