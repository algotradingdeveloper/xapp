"""FastAPI router for the organizations module."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from eaf.core.dependencies import AuthenticatedUser, DbSession, require_permission
from eaf.core.pagination import PagedResponse
from eaf.modules.organizations.repository import OrganizationRepository
from eaf.modules.organizations.schemas import (
    CreateOrganizationRequest,
    OrganizationResponse,
    PatchOrganizationRequest,
    UpdateOrganizationRequest,
)
from eaf.modules.organizations.service import OrganizationService
from eaf.shared.constants import Permissions
from eaf.shared.schemas import MessageResponse

router = APIRouter(prefix="/api/v1/organizations", tags=["organizations"])


def _get_service(session: DbSession) -> OrganizationService:
    return OrganizationService(OrganizationRepository(session))


# ── List ──────────────────────────────────────────────────────────────────


@router.get("", response_model=PagedResponse[OrganizationResponse])
async def list_organizations(
    _user: AuthenticatedUser,
    service: OrganizationService = Depends(_get_service),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
) -> PagedResponse[OrganizationResponse]:
    """List organizations with optional search and pagination."""
    items, total = await service.list(page=page, page_size=page_size, search=search)
    dtos = [OrganizationResponse.model_validate(o, from_attributes=True) for o in items]
    return PagedResponse[OrganizationResponse].create(dtos, page, page_size, total)


# ── Get by slug ───────────────────────────────────────────────────────────


@router.get("/by-slug/{slug}", response_model=OrganizationResponse)
async def get_organization_by_slug(
    slug: str,
    _user: AuthenticatedUser,
    service: OrganizationService = Depends(_get_service),
) -> OrganizationResponse:
    """Get a single organization by its unique slug."""
    org = await service.get_by_slug(slug)
    return OrganizationResponse.model_validate(org, from_attributes=True)


# ── Get by ID ─────────────────────────────────────────────────────────────


@router.get("/{org_id}", response_model=OrganizationResponse)
async def get_organization(
    org_id: UUID,
    _user: AuthenticatedUser,
    service: OrganizationService = Depends(_get_service),
) -> OrganizationResponse:
    """Get a single organization by ID."""
    org = await service.get_by_id(org_id)
    return OrganizationResponse.model_validate(org, from_attributes=True)


# ── Create ────────────────────────────────────────────────────────────────


@router.post("", response_model=OrganizationResponse, status_code=status.HTTP_201_CREATED)
async def create_organization(
    body: CreateOrganizationRequest,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Organizations.CREATE)),
    service: OrganizationService = Depends(_get_service),
) -> OrganizationResponse:
    """Create a new organization."""
    org = await service.create(body)
    return OrganizationResponse.model_validate(org, from_attributes=True)


# ── Update ────────────────────────────────────────────────────────────────


@router.put("/{org_id}", response_model=OrganizationResponse)
async def update_organization(
    org_id: UUID,
    body: UpdateOrganizationRequest,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Organizations.UPDATE)),
    service: OrganizationService = Depends(_get_service),
) -> OrganizationResponse:
    """Update an existing organization."""
    org = await service.update(org_id, body)
    return OrganizationResponse.model_validate(org, from_attributes=True)


# ── Partial Update ───────────────────────────────────────────────────────


@router.patch("/{org_id}", response_model=OrganizationResponse)
async def patch_organization(
    org_id: UUID,
    body: PatchOrganizationRequest,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Organizations.UPDATE)),
    service: OrganizationService = Depends(_get_service),
) -> OrganizationResponse:
    """Partially update an organization (only provided fields are changed)."""
    org = await service.patch(org_id, body)
    return OrganizationResponse.model_validate(org, from_attributes=True)


# ── Delete ────────────────────────────────────────────────────────────────


@router.delete("/{org_id}", response_model=MessageResponse)
async def delete_organization(
    org_id: UUID,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Organizations.DELETE)),
    service: OrganizationService = Depends(_get_service),
) -> MessageResponse:
    """Soft-delete an organization."""
    await service.delete(org_id)
    return MessageResponse(message="Organization deleted successfully")
