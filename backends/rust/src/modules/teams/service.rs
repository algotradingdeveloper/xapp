use sqlx::PgPool;
use uuid::Uuid;

use crate::core::errors::AppError;
use crate::core::pagination::{PagedRequest, PagedResponse};

use super::dto::{
    AddTeamMemberRequest, CreateTeamRequest, TeamMemberResponse, TeamResponse, UpdateTeamRequest,
};
use super::models::{Team, TeamMember};
use super::repository;

/// List teams with pagination.
pub async fn list(
    pool: &PgPool,
    org_id: Uuid,
    params: PagedRequest,
) -> Result<PagedResponse<TeamResponse>, AppError> {
    let (items, total) = repository::list_teams(
        pool,
        org_id,
        params.limit(),
        params.offset(),
        params.search.as_deref(),
    )
    .await?;

    let mut responses = Vec::with_capacity(items.len());
    for team in &items {
        let count = repository::member_count(pool, team.id).await?;
        responses.push(team_to_response(team, count));
    }

    Ok(PagedResponse::new(
        responses,
        params.page.max(1),
        params.limit(),
        total,
    ))
}

/// Get a single team by ID.
pub async fn get_by_id(
    pool: &PgPool,
    org_id: Uuid,
    team_id: Uuid,
) -> Result<TeamResponse, AppError> {
    let team = repository::find_by_id(pool, org_id, team_id)
        .await?
        .ok_or_else(|| AppError::NotFound("Team not found".into()))?;
    let count = repository::member_count(pool, team.id).await?;
    Ok(team_to_response(&team, count))
}

/// Create a new team.
pub async fn create(
    pool: &PgPool,
    org_id: Uuid,
    req: CreateTeamRequest,
) -> Result<TeamResponse, AppError> {
    let team =
        repository::insert_team(pool, Uuid::new_v4(), org_id, &req.name, req.description.as_deref())
            .await?;
    Ok(team_to_response(&team, 0))
}

/// Update an existing team.
pub async fn update(
    pool: &PgPool,
    org_id: Uuid,
    team_id: Uuid,
    req: UpdateTeamRequest,
) -> Result<TeamResponse, AppError> {
    repository::find_by_id(pool, org_id, team_id)
        .await?
        .ok_or_else(|| AppError::NotFound("Team not found".into()))?;

    let team = repository::update_team(
        pool,
        org_id,
        team_id,
        req.name.as_deref(),
        req.description.as_deref(),
    )
    .await?;

    let count = repository::member_count(pool, team.id).await?;
    Ok(team_to_response(&team, count))
}

/// Soft-delete a team.
pub async fn delete(pool: &PgPool, org_id: Uuid, team_id: Uuid) -> Result<(), AppError> {
    repository::delete_team(pool, org_id, team_id).await
}

/// List members of a team.
pub async fn list_members(
    pool: &PgPool,
    org_id: Uuid,
    team_id: Uuid,
) -> Result<Vec<TeamMemberResponse>, AppError> {
    repository::find_by_id(pool, org_id, team_id)
        .await?
        .ok_or_else(|| AppError::NotFound("Team not found".into()))?;

    let members = repository::list_members(pool, team_id).await?;
    Ok(members.iter().map(member_to_response).collect())
}

/// Add a member to a team.
pub async fn add_member(
    pool: &PgPool,
    org_id: Uuid,
    team_id: Uuid,
    req: AddTeamMemberRequest,
) -> Result<(), AppError> {
    repository::find_by_id(pool, org_id, team_id)
        .await?
        .ok_or_else(|| AppError::NotFound("Team not found".into()))?;

    repository::add_member(pool, team_id, req.user_id, &req.role).await
}

/// Remove a member from a team.
pub async fn remove_member(
    pool: &PgPool,
    org_id: Uuid,
    team_id: Uuid,
    user_id: Uuid,
) -> Result<(), AppError> {
    repository::find_by_id(pool, org_id, team_id)
        .await?
        .ok_or_else(|| AppError::NotFound("Team not found".into()))?;

    repository::remove_member(pool, team_id, user_id).await
}

fn team_to_response(team: &Team, member_count: i64) -> TeamResponse {
    TeamResponse {
        id: team.id,
        organization_id: team.organization_id,
        name: team.name.clone(),
        description: team.description.clone(),
        is_active: team.is_active,
        member_count,
        created_at: team.created_at,
        updated_at: team.updated_at,
    }
}

fn member_to_response(m: &TeamMember) -> TeamMemberResponse {
    TeamMemberResponse {
        user_id: m.user_id,
        username: m.username.clone(),
        email: m.email.clone(),
        first_name: m.first_name.clone(),
        last_name: m.last_name.clone(),
        role: m.role.clone(),
        joined_at: m.joined_at,
    }
}
