"""Data access layer for the identity module."""

from __future__ import annotations

import hashlib
import json
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from eaf.modules.identity.models import RefreshToken, UserCredential
from eaf.modules.users.models import User


class IdentityRepository:
    """Encapsulates all database queries related to authentication."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    # ── User lookups ──────────────────────────────────────────────────

    async def get_user_by_email(self, email: str) -> User | None:
        stmt = select(User).where(User.email == email, User.is_deleted == False)  # noqa: E712
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_user_by_id(self, user_id: UUID) -> User | None:
        stmt = select(User).where(User.id == user_id, User.is_deleted == False)  # noqa: E712
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_user_by_username(self, username: str) -> User | None:
        stmt = select(User).where(User.username == username, User.is_deleted == False)  # noqa: E712
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    # ── Credentials ───────────────────────────────────────────────────

    async def get_credential_by_user_id(self, user_id: UUID) -> UserCredential | None:
        stmt = select(UserCredential).where(UserCredential.user_id == user_id)
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def create_credential(self, user_id: UUID, password_hash: str) -> UserCredential:
        credential = UserCredential(user_id=user_id, password_hash=password_hash)
        self._session.add(credential)
        await self._session.flush()
        return credential

    async def update_credential_hash(self, user_id: UUID, password_hash: str) -> None:
        stmt = (
            update(UserCredential)
            .where(UserCredential.user_id == user_id)
            .values(password_hash=password_hash, updated_at=datetime.now(UTC))
        )
        await self._session.execute(stmt)

    # ── Refresh tokens ────────────────────────────────────────────────

    async def create_refresh_token(
        self,
        user_id: UUID,
        token_hash: str,
        expires_at: datetime,
        device_info: dict | None = None,
    ) -> RefreshToken:
        rt = RefreshToken(
            user_id=user_id,
            token_hash=token_hash,
            expires_at=expires_at,
            device_info=json.dumps(device_info) if device_info else None,
        )
        self._session.add(rt)
        await self._session.flush()
        return rt

    async def get_refresh_token_by_hash(self, token_hash: str) -> RefreshToken | None:
        stmt = select(RefreshToken).where(
            RefreshToken.token_hash == token_hash,
            RefreshToken.revoked_at == None,  # noqa: E711
        )
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def revoke_refresh_token(self, token_id: UUID) -> None:
        stmt = (
            update(RefreshToken)
            .where(RefreshToken.id == token_id)
            .values(revoked_at=datetime.now(UTC))
        )
        await self._session.execute(stmt)

    async def revoke_all_user_tokens(self, user_id: UUID) -> None:
        stmt = (
            update(RefreshToken)
            .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at == None)  # noqa: E711
            .values(revoked_at=datetime.now(UTC))
        )
        await self._session.execute(stmt)

    # ── MFA helpers ───────────────────────────────────────────────────

    async def set_mfa_secret(self, user_id: UUID, secret: str) -> None:
        stmt = update(User).where(User.id == user_id).values(mfa_secret=secret)
        await self._session.execute(stmt)

    async def enable_mfa(self, user_id: UUID) -> None:
        stmt = update(User).where(User.id == user_id).values(mfa_enabled=True)
        await self._session.execute(stmt)

    async def disable_mfa(self, user_id: UUID) -> None:
        stmt = update(User).where(User.id == user_id).values(mfa_enabled=False, mfa_secret=None)
        await self._session.execute(stmt)
