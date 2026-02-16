use sqlx::PgPool;
use uuid::Uuid;

use crate::core::errors::AppError;
use super::models::User;

/// List users within an organization with pagination and optional search.
pub async fn list_users(
    pool: &PgPool,
    org_id: Uuid,
    limit: i64,
    offset: i64,
    search: Option<&str>,
) -> Result<(Vec<User>, i64), AppError> {
    let search_pattern = search.map(|s| format!("%{s}%"));

    let items = sqlx::query_as::<_, User>(
        r#"
        SELECT id, organization_id, username, email, password_hash,
               first_name, last_name, is_active, is_super_admin,
               mfa_enabled, mfa_secret, email_verified, created_at, updated_at
        FROM users
        WHERE organization_id = $1
          AND ($2::text IS NULL OR username ILIKE $2 OR email ILIKE $2
               OR first_name ILIKE $2 OR last_name ILIKE $2)
        ORDER BY created_at DESC
        LIMIT $3 OFFSET $4
        "#,
    )
    .bind(org_id)
    .bind(&search_pattern)
    .bind(limit)
    .bind(offset)
    .fetch_all(pool)
    .await?;

    let count: (i64,) = sqlx::query_as(
        r#"
        SELECT COUNT(*)
        FROM users
        WHERE organization_id = $1
          AND ($2::text IS NULL OR username ILIKE $2 OR email ILIKE $2
               OR first_name ILIKE $2 OR last_name ILIKE $2)
        "#,
    )
    .bind(org_id)
    .bind(&search_pattern)
    .fetch_one(pool)
    .await?;

    Ok((items, count.0))
}

/// Find a user by ID within a specific organization.
pub async fn find_by_id(
    pool: &PgPool,
    org_id: Uuid,
    user_id: Uuid,
) -> Result<Option<User>, AppError> {
    let user = sqlx::query_as::<_, User>(
        r#"
        SELECT id, organization_id, username, email, password_hash,
               first_name, last_name, is_active, is_super_admin,
               mfa_enabled, mfa_secret, email_verified, created_at, updated_at
        FROM users
        WHERE id = $1 AND organization_id = $2
        "#,
    )
    .bind(user_id)
    .bind(org_id)
    .fetch_optional(pool)
    .await?;

    Ok(user)
}

/// Insert a new user into an organization.
pub async fn insert_user(
    pool: &PgPool,
    id: Uuid,
    org_id: Uuid,
    username: &str,
    email: &str,
    password_hash: &str,
    first_name: &str,
    last_name: &str,
) -> Result<User, AppError> {
    let user = sqlx::query_as::<_, User>(
        r#"
        INSERT INTO users (id, organization_id, username, email, password_hash,
                           first_name, last_name, is_active, is_super_admin,
                           mfa_enabled, email_verified, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, true, false, false, false, NOW(), NOW())
        RETURNING id, organization_id, username, email, password_hash,
                  first_name, last_name, is_active, is_super_admin,
                  mfa_enabled, mfa_secret, email_verified, created_at, updated_at
        "#,
    )
    .bind(id)
    .bind(org_id)
    .bind(username)
    .bind(email)
    .bind(password_hash)
    .bind(first_name)
    .bind(last_name)
    .fetch_one(pool)
    .await?;

    Ok(user)
}

/// Update a user's profile fields. Only non-None values are applied.
pub async fn update_user(
    pool: &PgPool,
    org_id: Uuid,
    user_id: Uuid,
    username: Option<&str>,
    email: Option<&str>,
    first_name: Option<&str>,
    last_name: Option<&str>,
) -> Result<User, AppError> {
    let user = sqlx::query_as::<_, User>(
        r#"
        UPDATE users
        SET username = COALESCE($3, username),
            email = COALESCE($4, email),
            first_name = COALESCE($5, first_name),
            last_name = COALESCE($6, last_name),
            updated_at = NOW()
        WHERE id = $1 AND organization_id = $2
        RETURNING id, organization_id, username, email, password_hash,
                  first_name, last_name, is_active, is_super_admin,
                  mfa_enabled, mfa_secret, email_verified, created_at, updated_at
        "#,
    )
    .bind(user_id)
    .bind(org_id)
    .bind(username)
    .bind(email)
    .bind(first_name)
    .bind(last_name)
    .fetch_one(pool)
    .await?;

    Ok(user)
}

/// Soft-delete a user by marking them inactive.
pub async fn delete_user(pool: &PgPool, org_id: Uuid, user_id: Uuid) -> Result<(), AppError> {
    let result = sqlx::query(
        "UPDATE users SET is_active = false, updated_at = NOW() WHERE id = $1 AND organization_id = $2",
    )
    .bind(user_id)
    .bind(org_id)
    .execute(pool)
    .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound("User not found".into()));
    }
    Ok(())
}

/// Assign a role to a user.
pub async fn assign_role(
    pool: &PgPool,
    user_id: Uuid,
    role_id: Uuid,
) -> Result<(), AppError> {
    sqlx::query(
        r#"
        INSERT INTO user_roles (user_id, role_id, created_at)
        VALUES ($1, $2, NOW())
        ON CONFLICT (user_id, role_id) DO NOTHING
        "#,
    )
    .bind(user_id)
    .bind(role_id)
    .execute(pool)
    .await?;
    Ok(())
}

/// Remove a role from a user.
pub async fn remove_role(
    pool: &PgPool,
    user_id: Uuid,
    role_id: Uuid,
) -> Result<(), AppError> {
    let result =
        sqlx::query("DELETE FROM user_roles WHERE user_id = $1 AND role_id = $2")
            .bind(user_id)
            .bind(role_id)
            .execute(pool)
            .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound("Role assignment not found".into()));
    }
    Ok(())
}

/// Set the is_active flag on a user.
pub async fn set_active(
    pool: &PgPool,
    org_id: Uuid,
    user_id: Uuid,
    active: bool,
) -> Result<User, AppError> {
    let user = sqlx::query_as::<_, User>(
        r#"
        UPDATE users
        SET is_active = $3, updated_at = NOW()
        WHERE id = $1 AND organization_id = $2
        RETURNING id, organization_id, username, email, password_hash,
                  first_name, last_name, is_active, is_super_admin,
                  mfa_enabled, mfa_secret, email_verified, created_at, updated_at
        "#,
    )
    .bind(user_id)
    .bind(org_id)
    .bind(active)
    .fetch_one(pool)
    .await?;

    Ok(user)
}

/// Find a user by ID (any org) for top-level user endpoints.
pub async fn find_by_id_any_org(
    pool: &PgPool,
    user_id: Uuid,
) -> Result<Option<User>, AppError> {
    let user = sqlx::query_as::<_, User>(
        r#"
        SELECT id, organization_id, username, email, password_hash,
               first_name, last_name, is_active, is_super_admin,
               mfa_enabled, mfa_secret, email_verified, created_at, updated_at
        FROM users
        WHERE id = $1
        "#,
    )
    .bind(user_id)
    .fetch_optional(pool)
    .await?;

    Ok(user)
}
