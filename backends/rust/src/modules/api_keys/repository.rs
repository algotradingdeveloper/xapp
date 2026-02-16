use sqlx::PgPool;
use uuid::Uuid;

use crate::core::errors::AppError;
use super::models::ApiKey;

/// List API keys within an organization.
pub async fn list_api_keys(
    pool: &PgPool,
    org_id: Uuid,
    limit: i64,
    offset: i64,
    search: Option<&str>,
) -> Result<(Vec<ApiKey>, i64), AppError> {
    let search_pattern = search.map(|s| format!("%{s}%"));

    let items = sqlx::query_as::<_, ApiKey>(
        r#"
        SELECT id, organization_id, user_id, name, key_hash, key_prefix,
               scopes, expires_at, is_active, created_at
        FROM api_keys
        WHERE organization_id = $1
          AND ($2::text IS NULL OR name ILIKE $2)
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
        FROM api_keys
        WHERE organization_id = $1
          AND ($2::text IS NULL OR name ILIKE $2)
        "#,
    )
    .bind(org_id)
    .bind(&search_pattern)
    .fetch_one(pool)
    .await?;

    Ok((items, count.0))
}

/// Find an API key by ID.
pub async fn find_by_id(
    pool: &PgPool,
    org_id: Uuid,
    key_id: Uuid,
) -> Result<Option<ApiKey>, AppError> {
    let key = sqlx::query_as::<_, ApiKey>(
        r#"
        SELECT id, organization_id, user_id, name, key_hash, key_prefix,
               scopes, expires_at, is_active, created_at
        FROM api_keys
        WHERE id = $1 AND organization_id = $2
        "#,
    )
    .bind(key_id)
    .bind(org_id)
    .fetch_optional(pool)
    .await?;

    Ok(key)
}

/// Insert a new API key.
pub async fn insert_api_key(
    pool: &PgPool,
    id: Uuid,
    org_id: Uuid,
    user_id: Option<Uuid>,
    name: &str,
    key_hash: &str,
    key_prefix: &str,
    scopes: &serde_json::Value,
    expires_at: Option<chrono::DateTime<chrono::Utc>>,
) -> Result<ApiKey, AppError> {
    let key = sqlx::query_as::<_, ApiKey>(
        r#"
        INSERT INTO api_keys (id, organization_id, user_id, name, key_hash, key_prefix,
                              scopes, expires_at, is_active, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true, NOW())
        RETURNING id, organization_id, user_id, name, key_hash, key_prefix,
                  scopes, expires_at, is_active, created_at
        "#,
    )
    .bind(id)
    .bind(org_id)
    .bind(user_id)
    .bind(name)
    .bind(key_hash)
    .bind(key_prefix)
    .bind(scopes)
    .bind(expires_at)
    .fetch_one(pool)
    .await?;

    Ok(key)
}

/// Hard-delete an API key.
pub async fn delete_api_key(pool: &PgPool, org_id: Uuid, key_id: Uuid) -> Result<(), AppError> {
    let result = sqlx::query("DELETE FROM api_keys WHERE id = $1 AND organization_id = $2")
        .bind(key_id)
        .bind(org_id)
        .execute(pool)
        .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound("API key not found".into()));
    }
    Ok(())
}

/// Find an API key by ID (any organization).
pub async fn find_by_id_any_org(
    pool: &PgPool,
    key_id: Uuid,
) -> Result<Option<ApiKey>, AppError> {
    let key = sqlx::query_as::<_, ApiKey>(
        r#"
        SELECT id, organization_id, user_id, name, key_hash, key_prefix,
               scopes, expires_at, is_active, created_at
        FROM api_keys
        WHERE id = $1
        "#,
    )
    .bind(key_id)
    .fetch_optional(pool)
    .await?;

    Ok(key)
}

/// Regenerate an API key (update hash, prefix, and re-activate).
pub async fn regenerate_api_key(
    pool: &PgPool,
    org_id: Uuid,
    key_id: Uuid,
    new_key_hash: &str,
    new_key_prefix: &str,
) -> Result<ApiKey, AppError> {
    let key = sqlx::query_as::<_, ApiKey>(
        r#"
        UPDATE api_keys
        SET key_hash = $3, key_prefix = $4, is_active = true
        WHERE id = $1 AND organization_id = $2
        RETURNING id, organization_id, user_id, name, key_hash, key_prefix,
                  scopes, expires_at, is_active, created_at
        "#,
    )
    .bind(key_id)
    .bind(org_id)
    .bind(new_key_hash)
    .bind(new_key_prefix)
    .fetch_one(pool)
    .await
    .map_err(|_| AppError::NotFound("API key not found".into()))?;

    Ok(key)
}

/// Revoke an API key (set is_active = false).
pub async fn revoke_api_key(pool: &PgPool, org_id: Uuid, key_id: Uuid) -> Result<(), AppError> {
    let result = sqlx::query(
        "UPDATE api_keys SET is_active = false WHERE id = $1 AND organization_id = $2",
    )
    .bind(key_id)
    .bind(org_id)
    .execute(pool)
    .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound("API key not found".into()));
    }
    Ok(())
}
