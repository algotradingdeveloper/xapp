"""Business logic for the users module."""

from __future__ import annotations

from typing import Sequence
from uuid import UUID

import structlog

from eaf.core.exceptions import ConflictError, NotFoundError
from eaf.core.security import hash_password
from eaf.modules.identity.models import UserCredential
from eaf.modules.users.models import User
from eaf.modules.users.repository import UserRepository
from eaf.modules.users.schemas import CreateUserRequest, UpdateUserRequest

logger = structlog.get_logger(__name__)


class UserService:
    """Manages user CRUD operations within an organization context."""

    def __init__(self, repo: UserRepository, session) -> None:  # type: ignore[no-untyped-def]
        self._repo = repo
        self._session = session

    async def get_by_id(self, user_id: UUID) -> User:
        user = await self._repo.get_by_id(user_id)
        if not user:
            raise NotFoundError(resource="User")
        return user

    async def list(
        self,
        organization_id: UUID,
        page: int = 1,
        page_size: int = 20,
        search: str | None = None,
    ) -> tuple[Sequence[User], int]:
        return await self._repo.list(
            organization_id=organization_id,
            page=page,
            page_size=page_size,
            search=search,
        )

    async def create(self, organization_id: UUID, request: CreateUserRequest) -> User:
        if await self._repo.get_by_email(request.email):
            raise ConflictError("A user with this email already exists")
        if await self._repo.get_by_username(request.username):
            raise ConflictError("A user with this username already exists")

        user = User(
            organization_id=organization_id,
            username=request.username,
            email=request.email,
            first_name=request.first_name,
            last_name=request.last_name,
        )
        user = await self._repo.create(user)

        # Create credential
        credential = UserCredential(user_id=user.id, password_hash=hash_password(request.password))
        self._session.add(credential)
        await self._session.flush()

        return user

    async def update(self, user_id: UUID, request: UpdateUserRequest) -> User:
        existing = await self._repo.get_by_id(user_id)
        if not existing:
            raise NotFoundError(resource="User")

        values = request.model_dump(exclude_unset=True, exclude_none=True)
        if not values:
            return existing

        # Check uniqueness for email/username if changed
        if "email" in values and values["email"] != existing.email:
            if await self._repo.get_by_email(values["email"]):
                raise ConflictError("A user with this email already exists")
        if "username" in values and values["username"] != existing.username:
            if await self._repo.get_by_username(values["username"]):
                raise ConflictError("A user with this username already exists")

        updated = await self._repo.update(user_id, values)
        if not updated:
            raise NotFoundError(resource="User")
        return updated

    async def delete(self, user_id: UUID) -> None:
        existing = await self._repo.get_by_id(user_id)
        if not existing:
            raise NotFoundError(resource="User")
        await self._repo.soft_delete(user_id)

    async def activate(self, user_id: UUID) -> User:
        existing = await self._repo.get_by_id(user_id)
        if not existing:
            raise NotFoundError(resource="User")
        await self._repo.activate(user_id)
        return await self.get_by_id(user_id)

    async def deactivate(self, user_id: UUID) -> User:
        existing = await self._repo.get_by_id(user_id)
        if not existing:
            raise NotFoundError(resource="User")
        await self._repo.deactivate(user_id)
        return await self.get_by_id(user_id)

    async def assign_role(self, user_id: UUID, role_id: UUID, organization_id: UUID) -> None:
        existing = await self._repo.get_by_id(user_id)
        if not existing:
            raise NotFoundError(resource="User")
        await self._repo.assign_role(user_id, role_id, organization_id)

    async def remove_role(self, user_id: UUID, role_id: UUID, organization_id: UUID) -> None:
        existing = await self._repo.get_by_id(user_id)
        if not existing:
            raise NotFoundError(resource="User")
        await self._repo.remove_role(user_id, role_id, organization_id)
