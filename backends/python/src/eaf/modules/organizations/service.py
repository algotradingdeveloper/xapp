"""Business logic for the organizations module."""

from __future__ import annotations

from typing import Sequence
from uuid import UUID

import structlog

from eaf.core.exceptions import ConflictError, NotFoundError
from eaf.modules.organizations.models import Organization
from eaf.modules.organizations.repository import OrganizationRepository
from eaf.modules.organizations.schemas import CreateOrganizationRequest, PatchOrganizationRequest, UpdateOrganizationRequest

logger = structlog.get_logger(__name__)


class OrganizationService:
    """Manages organization CRUD operations."""

    def __init__(self, repo: OrganizationRepository) -> None:
        self._repo = repo

    async def get_by_id(self, org_id: UUID) -> Organization:
        org = await self._repo.get_by_id(org_id)
        if not org:
            raise NotFoundError(resource="Organization")
        return org

    async def get_by_slug(self, slug: str) -> Organization:
        org = await self._repo.get_by_slug(slug)
        if not org:
            raise NotFoundError(resource="Organization")
        return org

    async def list(
        self,
        page: int = 1,
        page_size: int = 20,
        search: str | None = None,
    ) -> tuple[Sequence[Organization], int]:
        return await self._repo.list(page=page, page_size=page_size, search=search)

    async def create(self, request: CreateOrganizationRequest) -> Organization:
        existing = await self._repo.get_by_slug(request.slug)
        if existing:
            raise ConflictError("An organization with this slug already exists")

        org = Organization(
            name=request.name,
            slug=request.slug,
            display_name=request.display_name,
            subscription_tier=request.subscription_tier or "free",
            max_users=request.max_users or 10,
            max_teams=request.max_teams or 5,
        )
        return await self._repo.create(org)

    async def update(self, org_id: UUID, request: UpdateOrganizationRequest) -> Organization:
        existing = await self._repo.get_by_id(org_id)
        if not existing:
            raise NotFoundError(resource="Organization")

        values = request.model_dump(exclude_unset=True, exclude_none=True)
        # Remove settings from ORM update -- store separately if needed
        values.pop("settings", None)

        if not values:
            return existing

        updated = await self._repo.update(org_id, values)
        if not updated:
            raise NotFoundError(resource="Organization")
        return updated

    async def patch(self, org_id: UUID, request: PatchOrganizationRequest) -> Organization:
        existing = await self._repo.get_by_id(org_id)
        if not existing:
            raise NotFoundError(resource="Organization")

        values = request.model_dump(exclude_unset=True)
        # Remove settings from ORM update -- store separately if needed
        values.pop("settings", None)

        if not values:
            return existing

        updated = await self._repo.update(org_id, values)
        if not updated:
            raise NotFoundError(resource="Organization")
        return updated

    async def delete(self, org_id: UUID) -> None:
        existing = await self._repo.get_by_id(org_id)
        if not existing:
            raise NotFoundError(resource="Organization")
        await self._repo.soft_delete(org_id)
