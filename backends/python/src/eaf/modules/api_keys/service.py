"""Business logic for the api_keys module."""

from __future__ import annotations

from typing import Sequence
from uuid import UUID

import structlog

from eaf.core.config import Settings
from eaf.core.exceptions import ForbiddenError, NotFoundError
from eaf.core.security import generate_api_key
from eaf.modules.api_keys.models import ApiKey
from eaf.modules.api_keys.repository import ApiKeyRepository
from eaf.modules.api_keys.schemas import ApiKeyResponse, CreateApiKeyRequest
from eaf.shared.schemas import CreateApiKeyResponse

logger = structlog.get_logger(__name__)


class ApiKeyService:
    """Manages API key CRUD, revocation, and regeneration."""

    def __init__(self, repo: ApiKeyRepository, settings: Settings) -> None:
        self._repo = repo
        self._settings = settings

    async def get_by_id(self, key_id: UUID) -> ApiKeyResponse:
        key = await self._repo.get_by_id(key_id)
        if not key:
            raise NotFoundError(resource="ApiKey")
        return ApiKeyResponse.model_validate(key, from_attributes=True)

    async def list(
        self,
        organization_id: UUID,
        page: int = 1,
        page_size: int = 20,
        search: str | None = None,
    ) -> tuple[Sequence[ApiKeyResponse], int]:
        items, total = await self._repo.list(
            organization_id=organization_id,
            page=page,
            page_size=page_size,
            search=search,
        )
        return [ApiKeyResponse.model_validate(k, from_attributes=True) for k in items], total

    async def list_by_user(
        self,
        organization_id: UUID,
        user_id: UUID,
        page: int = 1,
        page_size: int = 20,
        search: str | None = None,
    ) -> tuple[Sequence[ApiKeyResponse], int]:
        items, total = await self._repo.list_by_user(
            organization_id=organization_id,
            user_id=user_id,
            page=page,
            page_size=page_size,
            search=search,
        )
        return [ApiKeyResponse.model_validate(k, from_attributes=True) for k in items], total

    async def create(
        self,
        organization_id: UUID,
        user_id: UUID,
        request: CreateApiKeyRequest,
    ) -> CreateApiKeyResponse:
        full_key, key_prefix, key_hash = generate_api_key(settings=self._settings)

        api_key = ApiKey(
            organization_id=organization_id,
            user_id=user_id,
            name=request.name,
            key_prefix=key_prefix,
            key_hash=key_hash,
            scopes=request.scopes,
            expires_at=request.expires_at,
        )
        api_key = await self._repo.create(api_key)

        return CreateApiKeyResponse(
            id=api_key.id,
            name=api_key.name,
            key=full_key,
            key_prefix=key_prefix,
            scopes=api_key.scopes,
            expires_at=api_key.expires_at,
        )

    async def revoke(self, key_id: UUID) -> None:
        existing = await self._repo.get_by_id(key_id)
        if not existing:
            raise NotFoundError(resource="ApiKey")
        await self._repo.revoke(key_id)

    async def delete(self, key_id: UUID) -> None:
        existing = await self._repo.get_by_id(key_id)
        if not existing:
            raise NotFoundError(resource="ApiKey")
        await self._repo.soft_delete(key_id)

    async def regenerate(self, key_id: UUID) -> CreateApiKeyResponse:
        """Regenerate an API key, producing a new secret while keeping the same record."""
        existing = await self._repo.get_by_id(key_id)
        if not existing:
            raise NotFoundError(resource="ApiKey")
        if not existing.is_active:
            raise ForbiddenError("Cannot regenerate a revoked API key")

        full_key, key_prefix, key_hash = generate_api_key(settings=self._settings)
        await self._repo.update_hash(key_id, key_prefix, key_hash)

        return CreateApiKeyResponse(
            id=existing.id,
            name=existing.name,
            key=full_key,
            key_prefix=key_prefix,
            scopes=existing.scopes,
            expires_at=existing.expires_at,
        )
