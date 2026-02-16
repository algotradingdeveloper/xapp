"""Data access layer for the teams module."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any, Sequence
from uuid import UUID

from sqlalchemy import Select, delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from eaf.core.pagination import apply_pagination
from eaf.modules.teams.models import Team, TeamMember
from eaf.modules.users.models import User


class TeamRepository:
    """Encapsulates all database queries for teams."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_by_id(self, team_id: UUID) -> Team | None:
        stmt = select(Team).where(Team.id == team_id, Team.is_deleted == False)  # noqa: E712
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def list(
        self,
        organization_id: UUID,
        page: int = 1,
        page_size: int = 20,
        search: str | None = None,
    ) -> tuple[Sequence[Team], int]:
        stmt: Select = select(Team).where(
            Team.organization_id == organization_id,
            Team.is_deleted == False,  # noqa: E712
        )
        if search:
            stmt = stmt.where(Team.name.ilike(f"%{search}%"))
        stmt = stmt.order_by(Team.created_at.desc())
        return await apply_pagination(self._session, stmt, page, page_size)

    async def create(self, team: Team) -> Team:
        self._session.add(team)
        await self._session.flush()
        return team

    async def update(self, team_id: UUID, values: dict) -> Team | None:
        values["updated_at"] = datetime.now(UTC)
        stmt = (
            update(Team)
            .where(Team.id == team_id, Team.is_deleted == False)  # noqa: E712
            .values(**values)
            .returning(Team)
        )
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def soft_delete(self, team_id: UUID) -> None:
        now = datetime.now(UTC)
        stmt = update(Team).where(Team.id == team_id).values(is_deleted=True, deleted_at=now, updated_at=now)
        await self._session.execute(stmt)

    # ── Members ───────────────────────────────────────────────────────

    async def get_member_count(self, team_id: UUID) -> int:
        stmt = select(func.count()).where(TeamMember.team_id == team_id)
        result = await self._session.execute(stmt)
        return result.scalar_one()

    async def get_members(self, team_id: UUID) -> Sequence[Any]:
        """Return team members joined with user information."""
        stmt = (
            select(
                TeamMember.user_id,
                User.username,
                User.email,
                User.first_name,
                User.last_name,
                TeamMember.role,
                TeamMember.joined_at,
            )
            .join(User, User.id == TeamMember.user_id)
            .where(TeamMember.team_id == team_id)
            .order_by(TeamMember.joined_at)
        )
        result = await self._session.execute(stmt)
        return result.all()

    async def add_member(
        self,
        team_id: UUID,
        user_id: UUID,
        organization_id: UUID,
        role: str = "member",
    ) -> TeamMember:
        member = TeamMember(
            team_id=team_id,
            user_id=user_id,
            organization_id=organization_id,
            role=role,
        )
        self._session.add(member)
        await self._session.flush()
        return member

    async def get_member(self, team_id: UUID, user_id: UUID) -> TeamMember | None:
        stmt = select(TeamMember).where(TeamMember.team_id == team_id, TeamMember.user_id == user_id)
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def remove_member(self, team_id: UUID, user_id: UUID) -> None:
        stmt = delete(TeamMember).where(TeamMember.team_id == team_id, TeamMember.user_id == user_id)
        await self._session.execute(stmt)
