use sqlx::PgPool;
use uuid::Uuid;

use crate::core::errors::AppError;
use crate::core::pagination::{PagedRequest, PagedResponse};

use super::dto::{
    AssignPermissionRequest, CreateRoleRequest, PermissionResponse, RoleResponse, UpdateRoleRequest,
};
use super::models::{Permission, Role};
use super::repository;

/// List roles for an organization.
pub async fn list(
    pool: &PgPool,
    org_id: Uuid,
    params: PagedRequest,
) -> Result<PagedResponse<RoleResponse>, AppError> {
    let (items, total) = repository::list_roles(
        pool,
        org_id,
        params.limit(),
        params.offset(),
        params.search.as_deref(),
    )
    .await?;

    let mut responses = Vec::with_capacity(items.len());
    for role in &items {
        let perms = repository::list_permissions(pool, role.id).await?;
        responses.push(role_to_response(role, Some(perms)));
    }

    Ok(PagedResponse::new(
        responses,
        params.page.max(1),
        params.limit(),
        total,
    ))
}

/// Get a single role by ID.
pub async fn get_by_id(pool: &PgPool, role_id: Uuid) -> Result<RoleResponse, AppError> {
    let role = repository::find_by_id(pool, role_id)
        .await?
        .ok_or_else(|| AppError::NotFound("Role not found".into()))?;

    let perms = repository::list_permissions(pool, role.id).await?;
    Ok(role_to_response(&role, Some(perms)))
}

/// Create a new custom role.
pub async fn create(
    pool: &PgPool,
    org_id: Uuid,
    req: CreateRoleRequest,
) -> Result<RoleResponse, AppError> {
    let role =
        repository::insert_role(pool, Uuid::new_v4(), org_id, &req.name, &req.display_name)
            .await?;
    Ok(role_to_response(&role, Some(vec![])))
}

/// Update a role (only non-system roles).
pub async fn update(
    pool: &PgPool,
    role_id: Uuid,
    req: UpdateRoleRequest,
) -> Result<RoleResponse, AppError> {
    let existing = repository::find_by_id(pool, role_id)
        .await?
        .ok_or_else(|| AppError::NotFound("Role not found".into()))?;

    if existing.is_system {
        return Err(AppError::Forbidden("Cannot modify system roles".into()));
    }

    let role = repository::update_role(
        pool,
        role_id,
        req.name.as_deref(),
        req.display_name.as_deref(),
    )
    .await?;

    let perms = repository::list_permissions(pool, role.id).await?;
    Ok(role_to_response(&role, Some(perms)))
}

/// Delete a custom role.
pub async fn delete(pool: &PgPool, role_id: Uuid) -> Result<(), AppError> {
    let existing = repository::find_by_id(pool, role_id)
        .await?
        .ok_or_else(|| AppError::NotFound("Role not found".into()))?;

    if existing.is_system {
        return Err(AppError::Forbidden("Cannot delete system roles".into()));
    }

    repository::delete_role(pool, role_id).await
}

/// List all system permissions (standalone endpoint).
pub async fn list_all_permissions(
    pool: &PgPool,
) -> Result<Vec<PermissionResponse>, AppError> {
    let perms = repository::list_all_permissions(pool).await?;
    Ok(perms.iter().map(perm_to_response).collect())
}

/// List permissions for a role.
pub async fn list_permissions(
    pool: &PgPool,
    role_id: Uuid,
) -> Result<Vec<PermissionResponse>, AppError> {
    repository::find_by_id(pool, role_id)
        .await?
        .ok_or_else(|| AppError::NotFound("Role not found".into()))?;

    let perms = repository::list_permissions(pool, role_id).await?;
    Ok(perms.iter().map(perm_to_response).collect())
}

/// Assign a permission to a role.
pub async fn assign_permission(
    pool: &PgPool,
    role_id: Uuid,
    req: AssignPermissionRequest,
) -> Result<(), AppError> {
    repository::find_by_id(pool, role_id)
        .await?
        .ok_or_else(|| AppError::NotFound("Role not found".into()))?;

    repository::assign_permission(pool, role_id, req.permission_id).await
}

/// Remove a permission from a role.
pub async fn remove_permission(
    pool: &PgPool,
    role_id: Uuid,
    permission_id: Uuid,
) -> Result<(), AppError> {
    repository::find_by_id(pool, role_id)
        .await?
        .ok_or_else(|| AppError::NotFound("Role not found".into()))?;

    repository::remove_permission(pool, role_id, permission_id).await
}

fn role_to_response(role: &Role, permissions: Option<Vec<Permission>>) -> RoleResponse {
    RoleResponse {
        id: role.id,
        organization_id: role.organization_id,
        name: role.name.clone(),
        display_name: role.display_name.clone(),
        is_system: role.is_system,
        permissions: permissions.map(|ps| ps.iter().map(perm_to_response).collect()),
        created_at: role.created_at,
    }
}

fn perm_to_response(p: &Permission) -> PermissionResponse {
    PermissionResponse {
        id: p.id,
        name: p.name.clone(),
        display_name: p.display_name.clone(),
        module: p.module.clone(),
        is_system: p.is_system,
    }
}
