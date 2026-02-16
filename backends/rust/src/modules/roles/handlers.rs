use actix_web::{web, HttpResponse};
use sqlx::PgPool;
use uuid::Uuid;
use validator::Validate;

use crate::core::auth::AuthenticatedUser;
use crate::core::errors::AppError;
use crate::core::pagination::PagedRequest;

use super::dto::{AssignPermissionRequest, CreateRoleRequest, UpdateRoleRequest};
use super::service;

/// GET /api/organizations/{org_id}/roles
pub async fn list(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<Uuid>,
    query: web::Query<PagedRequest>,
) -> Result<HttpResponse, AppError> {
    let org_id = path.into_inner();
    let result = service::list(pool.get_ref(), org_id, query.into_inner()).await?;
    Ok(HttpResponse::Ok().json(result))
}

/// POST /api/organizations/{org_id}/roles
pub async fn create(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<Uuid>,
    body: web::Json<CreateRoleRequest>,
) -> Result<HttpResponse, AppError> {
    body.validate()?;
    let org_id = path.into_inner();
    let role = service::create(pool.get_ref(), org_id, body.into_inner()).await?;
    Ok(HttpResponse::Created().json(role))
}

/// GET /api/organizations/{org_id}/roles/{role_id}
pub async fn get_by_id(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
) -> Result<HttpResponse, AppError> {
    let (_org_id, role_id) = path.into_inner();
    let role = service::get_by_id(pool.get_ref(), role_id).await?;
    Ok(HttpResponse::Ok().json(role))
}

/// PUT /api/organizations/{org_id}/roles/{role_id}
pub async fn update(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
    body: web::Json<UpdateRoleRequest>,
) -> Result<HttpResponse, AppError> {
    body.validate()?;
    let (_org_id, role_id) = path.into_inner();
    let role = service::update(pool.get_ref(), role_id, body.into_inner()).await?;
    Ok(HttpResponse::Ok().json(role))
}

/// DELETE /api/organizations/{org_id}/roles/{role_id}
pub async fn delete(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
) -> Result<HttpResponse, AppError> {
    let (_org_id, role_id) = path.into_inner();
    service::delete(pool.get_ref(), role_id).await?;
    Ok(HttpResponse::NoContent().finish())
}

/// GET /api/organizations/{org_id}/roles/{role_id}/permissions
pub async fn list_permissions(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
) -> Result<HttpResponse, AppError> {
    let (_org_id, role_id) = path.into_inner();
    let perms = service::list_permissions(pool.get_ref(), role_id).await?;
    Ok(HttpResponse::Ok().json(perms))
}

/// POST /api/organizations/{org_id}/roles/{role_id}/permissions
pub async fn assign_permission(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
    body: web::Json<AssignPermissionRequest>,
) -> Result<HttpResponse, AppError> {
    body.validate()?;
    let (_org_id, role_id) = path.into_inner();
    service::assign_permission(pool.get_ref(), role_id, body.into_inner()).await?;
    Ok(HttpResponse::NoContent().finish())
}

/// DELETE /api/organizations/{org_id}/roles/{role_id}/permissions/{permission_id}
pub async fn remove_permission(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid, Uuid)>,
) -> Result<HttpResponse, AppError> {
    let (_org_id, role_id, permission_id) = path.into_inner();
    service::remove_permission(pool.get_ref(), role_id, permission_id).await?;
    Ok(HttpResponse::NoContent().finish())
}

/// GET /api/v1/permissions
pub async fn list_all_permissions(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
) -> Result<HttpResponse, AppError> {
    let perms = service::list_all_permissions(pool.get_ref()).await?;
    Ok(HttpResponse::Ok().json(perms))
}
