use sqlx::PgPool;
use uuid::Uuid;

use crate::core::errors::AppError;
use crate::core::pagination::{PagedRequest, PagedResponse};

use super::dto::{CreateOrganizationRequest, OrganizationResponse, UpdateOrganizationRequest};
use super::models::Organization;
use super::repository;

/// List organizations with pagination and optional search.
pub async fn list(
    pool: &PgPool,
    params: PagedRequest,
) -> Result<PagedResponse<OrganizationResponse>, AppError> {
    let (items, total) =
        repository::list_organizations(pool, params.limit(), params.offset(), params.search.as_deref())
            .await?;

    let responses: Vec<OrganizationResponse> = items.iter().map(org_to_response).collect();

    Ok(PagedResponse::new(
        responses,
        params.page.max(1),
        params.limit(),
        total,
    ))
}

/// Get a single organization by ID.
pub async fn get_by_id(pool: &PgPool, id: Uuid) -> Result<OrganizationResponse, AppError> {
    let org = repository::find_by_id(pool, id)
        .await?
        .ok_or_else(|| AppError::NotFound("Organization not found".into()))?;
    Ok(org_to_response(&org))
}

/// Create a new organization.
pub async fn create(
    pool: &PgPool,
    req: CreateOrganizationRequest,
) -> Result<OrganizationResponse, AppError> {
    if repository::slug_exists(pool, &req.slug).await? {
        return Err(AppError::Conflict(
            "An organization with this slug already exists".into(),
        ));
    }

    let org = repository::insert_organization(
        pool,
        Uuid::new_v4(),
        &req.name,
        &req.slug,
        &req.display_name,
        req.subscription_tier.as_deref().unwrap_or("free"),
        req.max_users.unwrap_or(10),
        req.max_teams.unwrap_or(5),
    )
    .await?;

    Ok(org_to_response(&org))
}

/// Update an existing organization.
pub async fn update(
    pool: &PgPool,
    id: Uuid,
    req: UpdateOrganizationRequest,
) -> Result<OrganizationResponse, AppError> {
    // Ensure the org exists
    repository::find_by_id(pool, id)
        .await?
        .ok_or_else(|| AppError::NotFound("Organization not found".into()))?;

    let org = repository::update_organization(
        pool,
        id,
        req.name.as_deref(),
        req.display_name.as_deref(),
        req.subscription_tier.as_deref(),
        req.max_users,
        req.max_teams,
    )
    .await?;

    Ok(org_to_response(&org))
}

/// Get a single organization by slug.
pub async fn get_by_slug(pool: &PgPool, slug: &str) -> Result<OrganizationResponse, AppError> {
    let org = repository::find_by_slug(pool, slug)
        .await?
        .ok_or_else(|| AppError::NotFound("Organization not found".into()))?;
    Ok(org_to_response(&org))
}

/// Partial update of an organization (same logic as full update).
pub async fn patch(
    pool: &PgPool,
    id: Uuid,
    req: UpdateOrganizationRequest,
) -> Result<OrganizationResponse, AppError> {
    update(pool, id, req).await
}

/// Soft-delete an organization.
pub async fn delete(pool: &PgPool, id: Uuid) -> Result<(), AppError> {
    repository::delete_organization(pool, id).await
}

fn org_to_response(org: &Organization) -> OrganizationResponse {
    OrganizationResponse {
        id: org.id,
        name: org.name.clone(),
        slug: org.slug.clone(),
        display_name: org.display_name.clone(),
        is_active: org.is_active,
        subscription_tier: org.subscription_tier.clone(),
        max_users: org.max_users,
        max_teams: org.max_teams,
        created_at: org.created_at,
        updated_at: org.updated_at,
    }
}
