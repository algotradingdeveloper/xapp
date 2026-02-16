"""FastAPI router for the teams module."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from eaf.core.dependencies import AuthenticatedUser, DbSession, TenantDep, require_permission
from eaf.core.pagination import PagedResponse
from eaf.modules.teams.repository import TeamRepository
from eaf.modules.teams.schemas import (
    AddTeamMemberRequest,
    CreateTeamRequest,
    TeamMemberResponse,
    TeamResponse,
    UpdateTeamRequest,
)
from eaf.modules.teams.service import TeamService
from eaf.shared.constants import Permissions
from eaf.shared.schemas import MessageResponse

router = APIRouter(prefix="/api/v1/teams", tags=["teams"])


def _get_service(session: DbSession) -> TeamService:
    return TeamService(TeamRepository(session))


# ── List ──────────────────────────────────────────────────────────────────


@router.get("", response_model=PagedResponse[TeamResponse])
async def list_teams(
    tenant: TenantDep,
    _user: AuthenticatedUser,
    service: TeamService = Depends(_get_service),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
) -> PagedResponse[TeamResponse]:
    """List teams within the current tenant organization."""
    items, total = await service.list(
        organization_id=tenant.organization_id,
        page=page,
        page_size=page_size,
        search=search,
    )
    return PagedResponse[TeamResponse].create(items, page, page_size, total)


# ── Get by ID ─────────────────────────────────────────────────────────────


@router.get("/{team_id}", response_model=TeamResponse)
async def get_team(
    team_id: UUID,
    _user: AuthenticatedUser,
    service: TeamService = Depends(_get_service),
) -> TeamResponse:
    """Get a single team by ID."""
    return await service.get_by_id(team_id)


# ── Create ────────────────────────────────────────────────────────────────


@router.post("", response_model=TeamResponse, status_code=status.HTTP_201_CREATED)
async def create_team(
    body: CreateTeamRequest,
    tenant: TenantDep,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Teams.CREATE)),
    service: TeamService = Depends(_get_service),
) -> TeamResponse:
    """Create a new team within the current organization."""
    return await service.create(tenant.organization_id, body)


# ── Update ────────────────────────────────────────────────────────────────


@router.put("/{team_id}", response_model=TeamResponse)
async def update_team(
    team_id: UUID,
    body: UpdateTeamRequest,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Teams.UPDATE)),
    service: TeamService = Depends(_get_service),
) -> TeamResponse:
    """Update an existing team."""
    return await service.update(team_id, body)


# ── Delete ────────────────────────────────────────────────────────────────


@router.delete("/{team_id}", response_model=MessageResponse)
async def delete_team(
    team_id: UUID,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Teams.DELETE)),
    service: TeamService = Depends(_get_service),
) -> MessageResponse:
    """Soft-delete a team."""
    await service.delete(team_id)
    return MessageResponse(message="Team deleted successfully")


# ── Members ───────────────────────────────────────────────────────────────


@router.get("/{team_id}/members", response_model=list[TeamMemberResponse])
async def list_team_members(
    team_id: UUID,
    _user: AuthenticatedUser,
    service: TeamService = Depends(_get_service),
) -> list[TeamMemberResponse]:
    """List all members of a team."""
    members = await service.get_members(team_id)
    return [TeamMemberResponse(**m) for m in members]


@router.post("/{team_id}/members", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
async def add_team_member(
    team_id: UUID,
    body: AddTeamMemberRequest,
    tenant: TenantDep,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Teams.UPDATE)),
    service: TeamService = Depends(_get_service),
) -> MessageResponse:
    """Add a user to a team."""
    await service.add_member(team_id, tenant.organization_id, body)
    return MessageResponse(message="Member added successfully")


@router.delete("/{team_id}/members/{user_id}", response_model=MessageResponse)
async def remove_team_member(
    team_id: UUID,
    user_id: UUID,
    _user: AuthenticatedUser = Depends(require_permission(Permissions.Teams.UPDATE)),
    service: TeamService = Depends(_get_service),
) -> MessageResponse:
    """Remove a user from a team."""
    await service.remove_member(team_id, user_id)
    return MessageResponse(message="Member removed successfully")
