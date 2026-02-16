use actix_web::{web, HttpResponse};
use sqlx::PgPool;
use uuid::Uuid;
use validator::Validate;

use crate::core::auth::AuthenticatedUser;
use crate::core::errors::AppError;
use crate::core::pagination::PagedRequest;

use super::dto::{CreateOrganizationRequest, UpdateOrganizationRequest};
use super::service;

/// GET /api/organizations
pub async fn list(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    query: web::Query<PagedRequest>,
) -> Result<HttpResponse, AppError> {
    let result = service::list(pool.get_ref(), query.into_inner()).await?;
    Ok(HttpResponse::Ok().json(result))
}

/// POST /api/organizations
pub async fn create(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    body: web::Json<CreateOrganizationRequest>,
) -> Result<HttpResponse, AppError> {
    body.validate()?;
    let org = service::create(pool.get_ref(), body.into_inner()).await?;
    Ok(HttpResponse::Created().json(org))
}

/// GET /api/organizations/{id}
pub async fn get_by_id(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, AppError> {
    let id = path.into_inner();
    let org = service::get_by_id(pool.get_ref(), id).await?;
    Ok(HttpResponse::Ok().json(org))
}

/// PUT /api/organizations/{id}
pub async fn update(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<Uuid>,
    body: web::Json<UpdateOrganizationRequest>,
) -> Result<HttpResponse, AppError> {
    body.validate()?;
    let id = path.into_inner();
    let org = service::update(pool.get_ref(), id, body.into_inner()).await?;
    Ok(HttpResponse::Ok().json(org))
}

/// DELETE /api/organizations/{id}
pub async fn delete(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, AppError> {
    let id = path.into_inner();
    service::delete(pool.get_ref(), id).await?;
    Ok(HttpResponse::NoContent().finish())
}
