use actix_web::{web, HttpResponse};
use sqlx::PgPool;
use uuid::Uuid;
use validator::Validate;

use crate::core::auth::AuthenticatedUser;
use crate::core::errors::AppError;
use crate::core::pagination::PagedRequest;

use super::dto::{AssignRoleRequest, CreateUserRequest, UpdateUserRequest};
use super::service;

/// GET /api/organizations/{org_id}/users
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

/// POST /api/organizations/{org_id}/users
pub async fn create(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<Uuid>,
    body: web::Json<CreateUserRequest>,
) -> Result<HttpResponse, AppError> {
    body.validate()?;
    let org_id = path.into_inner();
    let user = service::create(pool.get_ref(), org_id, body.into_inner()).await?;
    Ok(HttpResponse::Created().json(user))
}

/// GET /api/organizations/{org_id}/users/{user_id}
pub async fn get_by_id(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
) -> Result<HttpResponse, AppError> {
    let (org_id, user_id) = path.into_inner();
    let user = service::get_by_id(pool.get_ref(), org_id, user_id).await?;
    Ok(HttpResponse::Ok().json(user))
}

/// PUT /api/organizations/{org_id}/users/{user_id}
pub async fn update(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
    body: web::Json<UpdateUserRequest>,
) -> Result<HttpResponse, AppError> {
    body.validate()?;
    let (org_id, user_id) = path.into_inner();
    let user = service::update(pool.get_ref(), org_id, user_id, body.into_inner()).await?;
    Ok(HttpResponse::Ok().json(user))
}

/// DELETE /api/organizations/{org_id}/users/{user_id}
pub async fn delete(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
) -> Result<HttpResponse, AppError> {
    let (org_id, user_id) = path.into_inner();
    service::delete(pool.get_ref(), org_id, user_id).await?;
    Ok(HttpResponse::NoContent().finish())
}

/// POST /api/organizations/{org_id}/users/{user_id}/roles
pub async fn assign_role(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
    body: web::Json<AssignRoleRequest>,
) -> Result<HttpResponse, AppError> {
    body.validate()?;
    let (org_id, user_id) = path.into_inner();
    service::assign_role(pool.get_ref(), org_id, user_id, body.role_id).await?;
    Ok(HttpResponse::NoContent().finish())
}

/// DELETE /api/organizations/{org_id}/users/{user_id}/roles/{role_id}
pub async fn remove_role(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid, Uuid)>,
) -> Result<HttpResponse, AppError> {
    let (org_id, user_id, role_id) = path.into_inner();
    service::remove_role(pool.get_ref(), org_id, user_id, role_id).await?;
    Ok(HttpResponse::NoContent().finish())
}

/// GET /api/v1/users/{id}/devices
pub async fn get_user_devices(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, AppError> {
    let user_id = path.into_inner();
    let devices = service::list_devices_for_user(pool.get_ref(), user_id).await?;
    Ok(HttpResponse::Ok().json(devices))
}

/// GET /api/v1/users/{id}/api-keys
pub async fn get_user_api_keys(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, AppError> {
    let user_id = path.into_inner();
    let keys = service::list_api_keys_for_user(pool.get_ref(), user_id).await?;
    Ok(HttpResponse::Ok().json(keys))
}

/// POST /api/v1/users/{id}/activate
pub async fn activate(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, AppError> {
    let user_id = path.into_inner();
    let user = service::activate(pool.get_ref(), user_id).await?;
    Ok(HttpResponse::Ok().json(user))
}

/// POST /api/v1/users/{id}/deactivate
pub async fn deactivate(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, AppError> {
    let user_id = path.into_inner();
    let user = service::deactivate(pool.get_ref(), user_id).await?;
    Ok(HttpResponse::Ok().json(user))
}
