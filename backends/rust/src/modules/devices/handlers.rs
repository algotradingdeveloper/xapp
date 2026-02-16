use actix_web::{web, HttpResponse};
use sqlx::PgPool;
use uuid::Uuid;
use validator::Validate;

use crate::core::auth::AuthenticatedUser;
use crate::core::errors::AppError;
use crate::core::pagination::PagedRequest;

use super::dto::{CreateDeviceRequest, UpdateDeviceRequest};
use super::service;

/// GET /api/organizations/{org_id}/devices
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

/// POST /api/organizations/{org_id}/devices
pub async fn create(
    pool: web::Data<PgPool>,
    user: AuthenticatedUser,
    path: web::Path<Uuid>,
    body: web::Json<CreateDeviceRequest>,
) -> Result<HttpResponse, AppError> {
    body.validate()?;
    let org_id = path.into_inner();
    let device =
        service::create(pool.get_ref(), org_id, Some(user.0.sub), body.into_inner()).await?;
    Ok(HttpResponse::Created().json(device))
}

/// GET /api/organizations/{org_id}/devices/{device_id}
pub async fn get_by_id(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
) -> Result<HttpResponse, AppError> {
    let (org_id, device_id) = path.into_inner();
    let device = service::get_by_id(pool.get_ref(), org_id, device_id).await?;
    Ok(HttpResponse::Ok().json(device))
}

/// PUT /api/organizations/{org_id}/devices/{device_id}
pub async fn update(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
    body: web::Json<UpdateDeviceRequest>,
) -> Result<HttpResponse, AppError> {
    body.validate()?;
    let (org_id, device_id) = path.into_inner();
    let device = service::update(pool.get_ref(), org_id, device_id, body.into_inner()).await?;
    Ok(HttpResponse::Ok().json(device))
}

/// DELETE /api/organizations/{org_id}/devices/{device_id}
pub async fn delete(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
) -> Result<HttpResponse, AppError> {
    let (org_id, device_id) = path.into_inner();
    service::delete(pool.get_ref(), org_id, device_id).await?;
    Ok(HttpResponse::NoContent().finish())
}

/// POST /api/organizations/{org_id}/devices/{device_id}/trust
pub async fn trust(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
) -> Result<HttpResponse, AppError> {
    let (org_id, device_id) = path.into_inner();
    let device = service::trust(pool.get_ref(), org_id, device_id).await?;
    Ok(HttpResponse::Ok().json(device))
}

/// POST /api/organizations/{org_id}/devices/{device_id}/untrust
pub async fn untrust(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
) -> Result<HttpResponse, AppError> {
    let (org_id, device_id) = path.into_inner();
    let device = service::untrust(pool.get_ref(), org_id, device_id).await?;
    Ok(HttpResponse::Ok().json(device))
}
