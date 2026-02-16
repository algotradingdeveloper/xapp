use sqlx::PgPool;
use uuid::Uuid;

use crate::core::errors::AppError;
use super::models::Organization;

/// List organizations with pagination.
pub async fn list_organizations(
    pool: &PgPool,
    limit: i64,
    offset: i64,
    search: Option<&str>,
) -> Result<(Vec<Organization>, i64), AppError> {
    let search_pattern = search.map(|s| format!("%{s}%"));

    let items = sqlx::query_as::<_, Organization>(
        r#"
        SELECT id, name, slug, display_name, is_active, subscription_tier,
               max_users, max_teams, created_at, updated_at
        FROM organizations
        WHERE ($1::text IS NULL OR name ILIKE $1 OR slug ILIKE $1)
        ORDER BY created_at DESC
        LIMIT $2 OFFSET $3
        "#,
    )
    .bind(&search_pattern)
    .bind(limit)
    .bind(offset)
    .fetch_all(pool)
    .await?;

    let count: (i64,) = sqlx::query_as(
        r#"
        SELECT COUNT(*)
        FROM organizations
        WHERE ($1::text IS NULL OR name ILIKE $1 OR slug ILIKE $1)
        "#,
    )
    .bind(&search_pattern)
    .fetch_one(pool)
    .await?;

    Ok((items, count.0))
}

/// Find an organization by ID.
pub async fn find_by_id(pool: &PgPool, id: Uuid) -> Result<Option<Organization>, AppError> {
    let org = sqlx::query_as::<_, Organization>(
        r#"
        SELECT id, name, slug, display_name, is_active, subscription_tier,
               max_users, max_teams, created_at, updated_at
        FROM organizations
        WHERE id = $1
        "#,
    )
    .bind(id)
    .fetch_optional(pool)
    .await?;

    Ok(org)
}

/// Find an organization by slug.
pub async fn find_by_slug(pool: &PgPool, slug: &str) -> Result<Option<Organization>, AppError> {
    let org = sqlx::query_as::<_, Organization>(
        r#"
        SELECT id, name, slug, display_name, is_active, subscription_tier,
               max_users, max_teams, created_at, updated_at
        FROM organizations
        WHERE slug = $1
        "#,
    )
    .bind(slug)
    .fetch_optional(pool)
    .await?;

    Ok(org)
}

/// Check if a slug is already taken.
pub async fn slug_exists(pool: &PgPool, slug: &str) -> Result<bool, AppError> {
    let row: (bool,) =
        sqlx::query_as("SELECT EXISTS(SELECT 1 FROM organizations WHERE slug = $1)")
            .bind(slug)
            .fetch_one(pool)
            .await?;
    Ok(row.0)
}

/// Insert a new organization.
pub async fn insert_organization(
    pool: &PgPool,
    id: Uuid,
    name: &str,
    slug: &str,
    display_name: &str,
    subscription_tier: &str,
    max_users: i32,
    max_teams: i32,
) -> Result<Organization, AppError> {
    let org = sqlx::query_as::<_, Organization>(
        r#"
        INSERT INTO organizations (id, name, slug, display_name, is_active,
                                   subscription_tier, max_users, max_teams,
                                   created_at, updated_at)
        VALUES ($1, $2, $3, $4, true, $5, $6, $7, NOW(), NOW())
        RETURNING id, name, slug, display_name, is_active, subscription_tier,
                  max_users, max_teams, created_at, updated_at
        "#,
    )
    .bind(id)
    .bind(name)
    .bind(slug)
    .bind(display_name)
    .bind(subscription_tier)
    .bind(max_users)
    .bind(max_teams)
    .fetch_one(pool)
    .await?;

    Ok(org)
}

/// Update an existing organization. Only non-None fields are applied.
pub async fn update_organization(
    pool: &PgPool,
    id: Uuid,
    name: Option<&str>,
    display_name: Option<&str>,
    subscription_tier: Option<&str>,
    max_users: Option<i32>,
    max_teams: Option<i32>,
) -> Result<Organization, AppError> {
    let org = sqlx::query_as::<_, Organization>(
        r#"
        UPDATE organizations
        SET name = COALESCE($2, name),
            display_name = COALESCE($3, display_name),
            subscription_tier = COALESCE($4, subscription_tier),
            max_users = COALESCE($5, max_users),
            max_teams = COALESCE($6, max_teams),
            updated_at = NOW()
        WHERE id = $1
        RETURNING id, name, slug, display_name, is_active, subscription_tier,
                  max_users, max_teams, created_at, updated_at
        "#,
    )
    .bind(id)
    .bind(name)
    .bind(display_name)
    .bind(subscription_tier)
    .bind(max_users)
    .bind(max_teams)
    .fetch_one(pool)
    .await?;

    Ok(org)
}

/// Soft-delete an organization by marking it inactive.
pub async fn delete_organization(pool: &PgPool, id: Uuid) -> Result<(), AppError> {
    let result =
        sqlx::query("UPDATE organizations SET is_active = false, updated_at = NOW() WHERE id = $1")
            .bind(id)
            .execute(pool)
            .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound("Organization not found".into()));
    }
    Ok(())
}
