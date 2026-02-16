"""Pydantic request/response schemas for the organizations module."""

from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


class CreateOrganizationRequest(BaseModel):
    """Request to create a new organization (tenant)."""

    name: str = Field(min_length=2, max_length=200)
    slug: str = Field(min_length=2, max_length=200, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    display_name: str = Field(min_length=2, max_length=200)
    subscription_tier: str | None = None
    max_users: int | None = Field(default=None, ge=1, le=100_000)
    max_teams: int | None = Field(default=None, ge=1, le=10_000)


class UpdateOrganizationRequest(BaseModel):
    """Request to update an existing organization."""

    name: str | None = Field(default=None, min_length=2, max_length=200)
    display_name: str | None = Field(default=None, min_length=2, max_length=200)
    subscription_tier: str | None = None
    max_users: int | None = Field(default=None, ge=1, le=100_000)
    max_teams: int | None = Field(default=None, ge=1, le=10_000)
    settings: dict[str, Any] | None = None


class PatchOrganizationRequest(BaseModel):
    """Request to partially update an organization (only provided fields are changed)."""

    name: str | None = Field(default=None, min_length=2, max_length=200)
    display_name: str | None = Field(default=None, min_length=2, max_length=200)
    subscription_tier: str | None = None
    max_users: int | None = Field(default=None, ge=1, le=100_000)
    max_teams: int | None = Field(default=None, ge=1, le=10_000)
    settings: dict[str, Any] | None = None


class OrganizationResponse(BaseModel):
    """Organization response DTO."""

    model_config = {"from_attributes": True}

    id: UUID
    name: str
    slug: str
    display_name: str
    is_active: bool
    subscription_tier: str
    max_users: int
    max_teams: int
    created_at: datetime
    updated_at: datetime | None = None
