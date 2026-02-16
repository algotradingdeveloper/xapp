use sqlx::PgPool;
use uuid::Uuid;

use crate::core::errors::AppError;
use super::models::{Permission, Role};

/// List roles within an organization (includes system-level roles).
pub async fn list_roles(
    pool: &PgPool,
    org_id: Uuid,
    limit: i64,
    offset: i64,
    search: Option<&str>,
) -> Result<(Vec<Role>, i64), AppError> {
    let search_pattern = search.map(|s| format!("%{s}%"));

    let items = sqlx::query_as::<_, Role>(
        r#"
        SELECT id, organization_id, name, display_name, is_system, created_at
        FROM roles
        WHERE (organization_id = $1 OR organization_id IS NULL)
          AND ($2::text IS NULL OR name ILIKE $2 OR display_name ILIKE $2)
        ORDER BY is_system DESC, created_at DESC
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
        FROM roles
        WHERE (organization_id = $1 OR organization_id IS NULL)
          AND ($2::text IS NULL OR name ILIKE $2 OR display_name ILIKE $2)
        "#,
    )
    .bind(org_id)
    .bind(&search_pattern)
    .fetch_one(pool)
    .await?;

    Ok((items, count.0))
}

/// Find a role by ID.
pub async fn find_by_id(pool: &PgPool, role_id: Uuid) -> Result<Option<Role>, AppError> {
    let role = sqlx::query_as::<_, Role>(
        "SELECT id, organization_id, name, display_name, is_system, created_at FROM roles WHERE id = $1",
    )
    .bind(role_id)
    .fetch_optional(pool)
    .await?;
    Ok(role)
}

/// Insert a new custom role.
pub async fn insert_role(
    pool: &PgPool,
    id: Uuid,
    org_id: Uuid,
    name: &str,
    display_name: &str,
) -> Result<Role, AppError> {
    let role = sqlx::query_as::<_, Role>(
        r#"
        INSERT INTO roles (id, organization_id, name, display_name, is_system, created_at)
        VALUES ($1, $2, $3, $4, false, NOW())
        RETURNING id, organization_id, name, display_name, is_system, created_at
        "#,
    )
    .bind(id)
    .bind(org_id)
    .bind(name)
    .bind(display_name)
    .fetch_one(pool)
    .await?;

    Ok(role)
}

/// Update a role. System roles cannot be updated.
pub async fn update_role(
    pool: &PgPool,
    role_id: Uuid,
    name: Option<&str>,
    display_name: Option<&str>,
) -> Result<Role, AppError> {
    let role = sqlx::query_as::<_, Role>(
        r#"
        UPDATE roles
        SET name = COALESCE($2, name),
            display_name = COALESCE($3, display_name)
        WHERE id = $1 AND is_system = false
        RETURNING id, organization_id, name, display_name, is_system, created_at
        "#,
    )
    .bind(role_id)
    .bind(name)
    .bind(display_name)
    .fetch_one(pool)
    .await?;

    Ok(role)
}

/// Delete a custom role.
pub async fn delete_role(pool: &PgPool, role_id: Uuid) -> Result<(), AppError> {
    let result = sqlx::query("DELETE FROM roles WHERE id = $1 AND is_system = false")
        .bind(role_id)
        .execute(pool)
        .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound(
            "Role not found or is a system role".into(),
        ));
    }
    Ok(())
}

/// List all system permissions.
pub async fn list_all_permissions(
    pool: &PgPool,
) -> Result<Vec<Permission>, AppError> {
    let perms = sqlx::query_as::<_, Permission>(
        r#"
        SELECT id, name, display_name, module, is_system
        FROM permissions
        ORDER BY module, name
        "#,
    )
    .fetch_all(pool)
    .await?;

    Ok(perms)
}

/// List permissions assigned to a role.
pub async fn list_permissions(
    pool: &PgPool,
    role_id: Uuid,
) -> Result<Vec<Permission>, AppError> {
    let perms = sqlx::query_as::<_, Permission>(
        r#"
        SELECT p.id, p.name, p.display_name, p.module, p.is_system
        FROM role_permissions rp
        JOIN permissions p ON p.id = rp.permission_id
        WHERE rp.role_id = $1
        ORDER BY p.module, p.name
        "#,
    )
    .bind(role_id)
    .fetch_all(pool)
    .await?;

    Ok(perms)
}

/// Assign a permission to a role.
pub async fn assign_permission(
    pool: &PgPool,
    role_id: Uuid,
    permission_id: Uuid,
) -> Result<(), AppError> {
    sqlx::query(
        r#"
        INSERT INTO role_permissions (role_id, permission_id, created_at)
        VALUES ($1, $2, NOW())
        ON CONFLICT (role_id, permission_id) DO NOTHING
        "#,
    )
    .bind(role_id)
    .bind(permission_id)
    .execute(pool)
    .await?;
    Ok(())
}

/// Remove a permission from a role.
pub async fn remove_permission(
    pool: &PgPool,
    role_id: Uuid,
    permission_id: Uuid,
) -> Result<(), AppError> {
    let result = sqlx::query(
        "DELETE FROM role_permissions WHERE role_id = $1 AND permission_id = $2",
    )
    .bind(role_id)
    .bind(permission_id)
    .execute(pool)
    .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound("Permission assignment not found".into()));
    }
    Ok(())
}
