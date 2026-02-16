"""Pydantic request/response schemas for the teams module."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class CreateTeamRequest(BaseModel):
    """Request to create a new team within an organization."""

    name: str = Field(min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=1000)


class UpdateTeamRequest(BaseModel):
    """Request to update an existing team."""

    name: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=1000)


class AddTeamMemberRequest(BaseModel):
    """Request to add a user as a member of a team."""

    user_id: UUID
    role: str = Field(default="member", pattern=r"^(member|lead|admin)$")


class TeamResponse(BaseModel):
    """Team response DTO."""

    model_config = {"from_attributes": True}

    id: UUID
    organization_id: UUID
    name: str
    description: str | None = None
    is_active: bool
    member_count: int = 0
    created_at: datetime
    updated_at: datetime | None = None


class TeamMemberResponse(BaseModel):
    """Team member response DTO."""

    model_config = {"from_attributes": True}

    user_id: UUID
    username: str
    email: str
    first_name: str
    last_name: str
    role: str
    joined_at: datetime
