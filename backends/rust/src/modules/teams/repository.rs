use sqlx::PgPool;
use uuid::Uuid;

use crate::core::errors::AppError;
use super::models::{Team, TeamMember};

/// List teams within an organization with pagination.
pub async fn list_teams(
    pool: &PgPool,
    org_id: Uuid,
    limit: i64,
    offset: i64,
    search: Option<&str>,
) -> Result<(Vec<Team>, i64), AppError> {
    let search_pattern = search.map(|s| format!("%{s}%"));

    let items = sqlx::query_as::<_, Team>(
        r#"
        SELECT id, organization_id, name, description, is_active, created_at, updated_at
        FROM teams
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
        FROM teams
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

/// Find a team by ID within an organization.
pub async fn find_by_id(
    pool: &PgPool,
    org_id: Uuid,
    team_id: Uuid,
) -> Result<Option<Team>, AppError> {
    let team = sqlx::query_as::<_, Team>(
        r#"
        SELECT id, organization_id, name, description, is_active, created_at, updated_at
        FROM teams
        WHERE id = $1 AND organization_id = $2
        "#,
    )
    .bind(team_id)
    .bind(org_id)
    .fetch_optional(pool)
    .await?;

    Ok(team)
}

/// Insert a new team.
pub async fn insert_team(
    pool: &PgPool,
    id: Uuid,
    org_id: Uuid,
    name: &str,
    description: Option<&str>,
) -> Result<Team, AppError> {
    let team = sqlx::query_as::<_, Team>(
        r#"
        INSERT INTO teams (id, organization_id, name, description, is_active, created_at, updated_at)
        VALUES ($1, $2, $3, $4, true, NOW(), NOW())
        RETURNING id, organization_id, name, description, is_active, created_at, updated_at
        "#,
    )
    .bind(id)
    .bind(org_id)
    .bind(name)
    .bind(description)
    .fetch_one(pool)
    .await?;

    Ok(team)
}

/// Update an existing team.
pub async fn update_team(
    pool: &PgPool,
    org_id: Uuid,
    team_id: Uuid,
    name: Option<&str>,
    description: Option<&str>,
) -> Result<Team, AppError> {
    let team = sqlx::query_as::<_, Team>(
        r#"
        UPDATE teams
        SET name = COALESCE($3, name),
            description = COALESCE($4, description),
            updated_at = NOW()
        WHERE id = $1 AND organization_id = $2
        RETURNING id, organization_id, name, description, is_active, created_at, updated_at
        "#,
    )
    .bind(team_id)
    .bind(org_id)
    .bind(name)
    .bind(description)
    .fetch_one(pool)
    .await?;

    Ok(team)
}

/// Soft-delete a team.
pub async fn delete_team(pool: &PgPool, org_id: Uuid, team_id: Uuid) -> Result<(), AppError> {
    let result = sqlx::query(
        "UPDATE teams SET is_active = false, updated_at = NOW() WHERE id = $1 AND organization_id = $2",
    )
    .bind(team_id)
    .bind(org_id)
    .execute(pool)
    .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound("Team not found".into()));
    }
    Ok(())
}

/// Get the number of members in a team.
pub async fn member_count(pool: &PgPool, team_id: Uuid) -> Result<i64, AppError> {
    let row: (i64,) =
        sqlx::query_as("SELECT COUNT(*) FROM team_members WHERE team_id = $1")
            .bind(team_id)
            .fetch_one(pool)
            .await?;
    Ok(row.0)
}

/// List members of a team by joining with the users table.
pub async fn list_members(pool: &PgPool, team_id: Uuid) -> Result<Vec<TeamMember>, AppError> {
    let members = sqlx::query_as::<_, TeamMember>(
        r#"
        SELECT u.id AS user_id, u.username, u.email, u.first_name, u.last_name,
               tm.role, tm.created_at AS joined_at
        FROM team_members tm
        JOIN users u ON u.id = tm.user_id
        WHERE tm.team_id = $1
        ORDER BY tm.created_at
        "#,
    )
    .bind(team_id)
    .fetch_all(pool)
    .await?;

    Ok(members)
}

/// Add a user to a team.
pub async fn add_member(
    pool: &PgPool,
    team_id: Uuid,
    user_id: Uuid,
    role: &str,
) -> Result<(), AppError> {
    sqlx::query(
        r#"
        INSERT INTO team_members (team_id, user_id, role, created_at)
        VALUES ($1, $2, $3, NOW())
        ON CONFLICT (team_id, user_id) DO NOTHING
        "#,
    )
    .bind(team_id)
    .bind(user_id)
    .bind(role)
    .execute(pool)
    .await?;
    Ok(())
}

/// Remove a user from a team.
pub async fn remove_member(
    pool: &PgPool,
    team_id: Uuid,
    user_id: Uuid,
) -> Result<(), AppError> {
    let result =
        sqlx::query("DELETE FROM team_members WHERE team_id = $1 AND user_id = $2")
            .bind(team_id)
            .bind(user_id)
            .execute(pool)
            .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound("Team member not found".into()));
    }
    Ok(())
}
