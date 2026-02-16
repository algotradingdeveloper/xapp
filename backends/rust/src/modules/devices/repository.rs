use sqlx::PgPool;
use uuid::Uuid;

use crate::core::errors::AppError;
use super::models::Device;

/// List devices within an organization.
pub async fn list_devices(
    pool: &PgPool,
    org_id: Uuid,
    limit: i64,
    offset: i64,
    search: Option<&str>,
) -> Result<(Vec<Device>, i64), AppError> {
    let search_pattern = search.map(|s| format!("%{s}%"));

    let items = sqlx::query_as::<_, Device>(
        r#"
        SELECT id, organization_id, user_id, name, device_type, platform,
               device_identifier, is_trusted, last_seen_at, metadata,
               created_at, updated_at
        FROM devices
        WHERE organization_id = $1
          AND ($2::text IS NULL OR name ILIKE $2 OR device_identifier ILIKE $2)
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
        FROM devices
        WHERE organization_id = $1
          AND ($2::text IS NULL OR name ILIKE $2 OR device_identifier ILIKE $2)
        "#,
    )
    .bind(org_id)
    .bind(&search_pattern)
    .fetch_one(pool)
    .await?;

    Ok((items, count.0))
}

/// Find a device by ID.
pub async fn find_by_id(
    pool: &PgPool,
    org_id: Uuid,
    device_id: Uuid,
) -> Result<Option<Device>, AppError> {
    let device = sqlx::query_as::<_, Device>(
        r#"
        SELECT id, organization_id, user_id, name, device_type, platform,
               device_identifier, is_trusted, last_seen_at, metadata,
               created_at, updated_at
        FROM devices
        WHERE id = $1 AND organization_id = $2
        "#,
    )
    .bind(device_id)
    .bind(org_id)
    .fetch_optional(pool)
    .await?;

    Ok(device)
}

/// Insert a new device.
pub async fn insert_device(
    pool: &PgPool,
    id: Uuid,
    org_id: Uuid,
    user_id: Option<Uuid>,
    name: &str,
    device_type: &str,
    platform: &str,
    device_identifier: &str,
    metadata: Option<&serde_json::Value>,
) -> Result<Device, AppError> {
    let device = sqlx::query_as::<_, Device>(
        r#"
        INSERT INTO devices (id, organization_id, user_id, name, device_type, platform,
                             device_identifier, is_trusted, metadata, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, false, $8, NOW(), NOW())
        RETURNING id, organization_id, user_id, name, device_type, platform,
                  device_identifier, is_trusted, last_seen_at, metadata,
                  created_at, updated_at
        "#,
    )
    .bind(id)
    .bind(org_id)
    .bind(user_id)
    .bind(name)
    .bind(device_type)
    .bind(platform)
    .bind(device_identifier)
    .bind(metadata)
    .fetch_one(pool)
    .await?;

    Ok(device)
}

/// Update device fields.
pub async fn update_device(
    pool: &PgPool,
    org_id: Uuid,
    device_id: Uuid,
    name: Option<&str>,
    metadata: Option<&serde_json::Value>,
) -> Result<Device, AppError> {
    let device = sqlx::query_as::<_, Device>(
        r#"
        UPDATE devices
        SET name = COALESCE($3, name),
            metadata = COALESCE($4, metadata),
            updated_at = NOW()
        WHERE id = $1 AND organization_id = $2
        RETURNING id, organization_id, user_id, name, device_type, platform,
                  device_identifier, is_trusted, last_seen_at, metadata,
                  created_at, updated_at
        "#,
    )
    .bind(device_id)
    .bind(org_id)
    .bind(name)
    .bind(metadata)
    .fetch_one(pool)
    .await?;

    Ok(device)
}

/// Delete a device.
pub async fn delete_device(pool: &PgPool, org_id: Uuid, device_id: Uuid) -> Result<(), AppError> {
    let result = sqlx::query("DELETE FROM devices WHERE id = $1 AND organization_id = $2")
        .bind(device_id)
        .bind(org_id)
        .execute(pool)
        .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound("Device not found".into()));
    }
    Ok(())
}

/// Set the trusted flag on a device.
pub async fn set_trusted(
    pool: &PgPool,
    org_id: Uuid,
    device_id: Uuid,
    trusted: bool,
) -> Result<Device, AppError> {
    let device = sqlx::query_as::<_, Device>(
        r#"
        UPDATE devices
        SET is_trusted = $3, updated_at = NOW()
        WHERE id = $1 AND organization_id = $2
        RETURNING id, organization_id, user_id, name, device_type, platform,
                  device_identifier, is_trusted, last_seen_at, metadata,
                  created_at, updated_at
        "#,
    )
    .bind(device_id)
    .bind(org_id)
    .bind(trusted)
    .fetch_one(pool)
    .await?;

    Ok(device)
}
