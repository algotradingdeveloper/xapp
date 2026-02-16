"""Data access layer for the users module."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Sequence
from uuid import UUID

from sqlalchemy import Select, delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from eaf.core.pagination import apply_pagination
from eaf.modules.users.models import User, UserRole


class UserRepository:
    """Encapsulates all database queries for users."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_by_id(self, user_id: UUID) -> User | None:
        stmt = select(User).where(User.id == user_id, User.is_deleted == False)  # noqa: E712
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_by_email(self, email: str) -> User | None:
        stmt = select(User).where(User.email == email, User.is_deleted == False)  # noqa: E712
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_by_username(self, username: str) -> User | None:
        stmt = select(User).where(User.username == username, User.is_deleted == False)  # noqa: E712
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def list(
        self,
        organization_id: UUID,
        page: int = 1,
        page_size: int = 20,
        search: str | None = None,
    ) -> tuple[Sequence[User], int]:
        stmt: Select = select(User).where(
            User.organization_id == organization_id,
            User.is_deleted == False,  # noqa: E712
        )
        if search:
            pattern = f"%{search}%"
            stmt = stmt.where(
                User.username.ilike(pattern)
                | User.email.ilike(pattern)
                | User.first_name.ilike(pattern)
                | User.last_name.ilike(pattern)
            )
        stmt = stmt.order_by(User.created_at.desc())
        return await apply_pagination(self._session, stmt, page, page_size)

    async def create(self, user: User) -> User:
        self._session.add(user)
        await self._session.flush()
        return user

    async def update(self, user_id: UUID, values: dict) -> User | None:
        values["updated_at"] = datetime.now(UTC)
        stmt = (
            update(User)
            .where(User.id == user_id, User.is_deleted == False)  # noqa: E712
            .values(**values)
            .returning(User)
        )
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def soft_delete(self, user_id: UUID) -> None:
        now = datetime.now(UTC)
        stmt = update(User).where(User.id == user_id).values(is_deleted=True, deleted_at=now, updated_at=now)
        await self._session.execute(stmt)

    async def activate(self, user_id: UUID) -> None:
        stmt = update(User).where(User.id == user_id).values(is_active=True, updated_at=datetime.now(UTC))
        await self._session.execute(stmt)

    async def deactivate(self, user_id: UUID) -> None:
        stmt = update(User).where(User.id == user_id).values(is_active=False, updated_at=datetime.now(UTC))
        await self._session.execute(stmt)

    # ── Role assignments ──────────────────────────────────────────────

    async def get_user_roles(self, user_id: UUID, organization_id: UUID) -> Sequence[UserRole]:
        stmt = select(UserRole).where(UserRole.user_id == user_id, UserRole.organization_id == organization_id)
        result = await self._session.execute(stmt)
        return result.scalars().all()

    async def assign_role(self, user_id: UUID, role_id: UUID, organization_id: UUID) -> UserRole:
        ur = UserRole(user_id=user_id, role_id=role_id, organization_id=organization_id)
        self._session.add(ur)
        await self._session.flush()
        return ur

    async def remove_role(self, user_id: UUID, role_id: UUID, organization_id: UUID) -> None:
        stmt = delete(UserRole).where(
            UserRole.user_id == user_id,
            UserRole.role_id == role_id,
            UserRole.organization_id == organization_id,
        )
        await self._session.execute(stmt)
