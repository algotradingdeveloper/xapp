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

/// Activate a user.
pub async fn activate(
    pool: &PgPool,
    user_id: Uuid,
) -> Result<UserResponse, AppError> {
    let user = repository::find_by_id_any_org(pool, user_id)
        .await?
        .ok_or_else(|| AppError::NotFound("User not found".into()))?;

    let updated = repository::set_active(pool, user.organization_id, user_id, true).await?;
    Ok(user_to_response(&updated))
}

/// Deactivate a user.
pub async fn deactivate(
    pool: &PgPool,
    user_id: Uuid,
) -> Result<UserResponse, AppError> {
    let user = repository::find_by_id_any_org(pool, user_id)
        .await?
        .ok_or_else(|| AppError::NotFound("User not found".into()))?;

    let updated = repository::set_active(pool, user.organization_id, user_id, false).await?;
    Ok(user_to_response(&updated))
}

/// List devices belonging to a specific user.
pub async fn list_devices_for_user(
    pool: &PgPool,
    user_id: Uuid,
) -> Result<Vec<crate::modules::devices::dto::DeviceResponse>, AppError> {
    repository::find_by_id_any_org(pool, user_id)
        .await?
        .ok_or_else(|| AppError::NotFound("User not found".into()))?;

    let devices = sqlx::query_as::<_, crate::modules::devices::models::Device>(
        r#"
        SELECT id, organization_id, user_id, name, device_type, platform,
               device_identifier, is_trusted, last_seen_at, metadata,
               created_at, updated_at
        FROM devices
        WHERE user_id = $1
        ORDER BY created_at DESC
        "#,
    )
    .bind(user_id)
    .fetch_all(pool)
    .await?;

    Ok(devices
        .iter()
        .map(|d| crate::modules::devices::dto::DeviceResponse {
            id: d.id,
            organization_id: d.organization_id,
            user_id: d.user_id,
            name: d.name.clone(),
            device_type: d.device_type.clone(),
            platform: d.platform.clone(),
            device_identifier: d.device_identifier.clone(),
            is_trusted: d.is_trusted,
            last_seen_at: d.last_seen_at,
            metadata: d.metadata.clone(),
            created_at: d.created_at,
            updated_at: d.updated_at,
        })
        .collect())
}

/// List API keys belonging to a specific user.
pub async fn list_api_keys_for_user(
    pool: &PgPool,
    user_id: Uuid,
) -> Result<Vec<crate::modules::api_keys::dto::ApiKeyResponse>, AppError> {
    repository::find_by_id_any_org(pool, user_id)
        .await?
        .ok_or_else(|| AppError::NotFound("User not found".into()))?;

    let keys = sqlx::query_as::<_, crate::modules::api_keys::models::ApiKey>(
        r#"
        SELECT id, organization_id, user_id, name, key_hash, key_prefix,
               scopes, expires_at, is_active, created_at
        FROM api_keys
        WHERE user_id = $1
        ORDER BY created_at DESC
        "#,
    )
    .bind(user_id)
    .fetch_all(pool)
    .await?;

    Ok(keys
        .iter()
        .map(|k| {
            let scopes: Vec<String> = serde_json::from_value(k.scopes.clone()).unwrap_or_default();
            crate::modules::api_keys::dto::ApiKeyResponse {
                id: k.id,
                organization_id: k.organization_id,
                user_id: k.user_id,
                name: k.name.clone(),
                key_prefix: k.key_prefix.clone(),
                scopes,
                expires_at: k.expires_at,
                is_active: k.is_active,
                created_at: k.created_at,
            }
        })
        .collect())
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
