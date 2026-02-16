"""Business logic for the teams module."""

from __future__ import annotations

from typing import Any, Sequence
from uuid import UUID

import structlog

from eaf.core.exceptions import ConflictError, NotFoundError
from eaf.modules.teams.models import Team
from eaf.modules.teams.repository import TeamRepository
from eaf.modules.teams.schemas import AddTeamMemberRequest, CreateTeamRequest, TeamResponse, UpdateTeamRequest

logger = structlog.get_logger(__name__)


class TeamService:
    """Manages team CRUD operations and membership."""

    def __init__(self, repo: TeamRepository) -> None:
        self._repo = repo

    async def get_by_id(self, team_id: UUID) -> TeamResponse:
        team = await self._repo.get_by_id(team_id)
        if not team:
            raise NotFoundError(resource="Team")
        member_count = await self._repo.get_member_count(team_id)
        resp = TeamResponse.model_validate(team, from_attributes=True)
        resp.member_count = member_count
        return resp

    async def list(
        self,
        organization_id: UUID,
        page: int = 1,
        page_size: int = 20,
        search: str | None = None,
    ) -> tuple[Sequence[TeamResponse], int]:
        items, total = await self._repo.list(
            organization_id=organization_id,
            page=page,
            page_size=page_size,
            search=search,
        )
        responses: list[TeamResponse] = []
        for team in items:
            count = await self._repo.get_member_count(team.id)
            resp = TeamResponse.model_validate(team, from_attributes=True)
            resp.member_count = count
            responses.append(resp)
        return responses, total

    async def create(self, organization_id: UUID, request: CreateTeamRequest) -> TeamResponse:
        team = Team(
            organization_id=organization_id,
            name=request.name,
            description=request.description,
        )
        team = await self._repo.create(team)
        resp = TeamResponse.model_validate(team, from_attributes=True)
        resp.member_count = 0
        return resp

    async def update(self, team_id: UUID, request: UpdateTeamRequest) -> TeamResponse:
        existing = await self._repo.get_by_id(team_id)
        if not existing:
            raise NotFoundError(resource="Team")

        values = request.model_dump(exclude_unset=True, exclude_none=True)
        if not values:
            return await self.get_by_id(team_id)

        updated = await self._repo.update(team_id, values)
        if not updated:
            raise NotFoundError(resource="Team")
        member_count = await self._repo.get_member_count(team_id)
        resp = TeamResponse.model_validate(updated, from_attributes=True)
        resp.member_count = member_count
        return resp

    async def delete(self, team_id: UUID) -> None:
        existing = await self._repo.get_by_id(team_id)
        if not existing:
            raise NotFoundError(resource="Team")
        await self._repo.soft_delete(team_id)

    # ── Members ───────────────────────────────────────────────────────

    async def get_members(self, team_id: UUID) -> list[dict[str, Any]]:
        team = await self._repo.get_by_id(team_id)
        if not team:
            raise NotFoundError(resource="Team")
        rows = await self._repo.get_members(team_id)
        return [
            {
                "user_id": row.user_id,
                "username": row.username,
                "email": row.email,
                "first_name": row.first_name,
                "last_name": row.last_name,
                "role": row.role,
                "joined_at": row.joined_at,
            }
            for row in rows
        ]

    async def add_member(
        self,
        team_id: UUID,
        organization_id: UUID,
        request: AddTeamMemberRequest,
    ) -> None:
        team = await self._repo.get_by_id(team_id)
        if not team:
            raise NotFoundError(resource="Team")

        existing = await self._repo.get_member(team_id, request.user_id)
        if existing:
            raise ConflictError("User is already a member of this team")

        await self._repo.add_member(team_id, request.user_id, organization_id, request.role)

    async def remove_member(self, team_id: UUID, user_id: UUID) -> None:
        team = await self._repo.get_by_id(team_id)
        if not team:
            raise NotFoundError(resource="Team")

        existing = await self._repo.get_member(team_id, user_id)
        if not existing:
            raise NotFoundError(resource="TeamMember")

        await self._repo.remove_member(team_id, user_id)
