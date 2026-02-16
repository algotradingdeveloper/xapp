use sqlx::PgPool;
use uuid::Uuid;

use crate::core::auth::hash_password;
use crate::core::errors::AppError;
use crate::core::pagination::{PagedRequest, PagedResponse};

use super::dto::{CreateUserRequest, UpdateUserRequest, UserResponse};
use super::models::User;
use super::repository;

/// List users within an organization.
pub async fn list(
    pool: &PgPool,
    org_id: Uuid,
    params: PagedRequest,
) -> Result<PagedResponse<UserResponse>, AppError> {
    let (items, total) = repository::list_users(
        pool,
        org_id,
        params.limit(),
        params.offset(),
        params.search.as_deref(),
    )
    .await?;

    let responses: Vec<UserResponse> = items.iter().map(user_to_response).collect();
    Ok(PagedResponse::new(
        responses,
        params.page.max(1),
        params.limit(),
        total,
    ))
}

/// Get a single user by ID.
pub async fn get_by_id(
    pool: &PgPool,
    org_id: Uuid,
    user_id: Uuid,
) -> Result<UserResponse, AppError> {
    let user = repository::find_by_id(pool, org_id, user_id)
        .await?
        .ok_or_else(|| AppError::NotFound("User not found".into()))?;
    Ok(user_to_response(&user))
}

/// Create a new user within an organization.
pub async fn create(
    pool: &PgPool,
    org_id: Uuid,
    req: CreateUserRequest,
) -> Result<UserResponse, AppError> {
    let password_hash = hash_password(&req.password)?;

    let user = repository::insert_user(
        pool,
        Uuid::new_v4(),
        org_id,
        &req.username,
        &req.email,
        &password_hash,
        &req.first_name,
        &req.last_name,
    )
    .await?;

    Ok(user_to_response(&user))
}

/// Update an existing user.
pub async fn update(
    pool: &PgPool,
    org_id: Uuid,
    user_id: Uuid,
    req: UpdateUserRequest,
) -> Result<UserResponse, AppError> {
    // Ensure the user exists first
    repository::find_by_id(pool, org_id, user_id)
        .await?
        .ok_or_else(|| AppError::NotFound("User not found".into()))?;

    let user = repository::update_user(
        pool,
        org_id,
        user_id,
        req.username.as_deref(),
        req.email.as_deref(),
        req.first_name.as_deref(),
        req.last_name.as_deref(),
    )
    .await?;

    Ok(user_to_response(&user))
}

/// Soft-delete a user.
pub async fn delete(pool: &PgPool, org_id: Uuid, user_id: Uuid) -> Result<(), AppError> {
    repository::delete_user(pool, org_id, user_id).await
}

/// Assign a role to a user.
pub async fn assign_role(
    pool: &PgPool,
    org_id: Uuid,
    user_id: Uuid,
    role_id: Uuid,
) -> Result<(), AppError> {
    // Verify the user belongs to the organization
    repository::find_by_id(pool, org_id, user_id)
        .await?
        .ok_or_else(|| AppError::NotFound("User not found".into()))?;

    repository::assign_role(pool, user_id, role_id).await
}

/// Remove a role from a user.
pub async fn remove_role(
    pool: &PgPool,
    org_id: Uuid,
    user_id: Uuid,
    role_id: Uuid,
) -> Result<(), AppError> {
    repository::find_by_id(pool, org_id, user_id)
        .await?
        .ok_or_else(|| AppError::NotFound("User not found".into()))?;

    repository::remove_role(pool, user_id, role_id).await
}

fn user_to_response(user: &User) -> UserResponse {
    UserResponse {
        id: user.id,
        organization_id: user.organization_id,
        username: user.username.clone(),
        email: user.email.clone(),
        first_name: user.first_name.clone(),
        last_name: user.last_name.clone(),
        is_active: user.is_active,
        is_super_admin: user.is_super_admin,
        mfa_enabled: user.mfa_enabled,
        email_verified: user.email_verified,
        created_at: user.created_at,
        updated_at: user.updated_at,
    }
}
