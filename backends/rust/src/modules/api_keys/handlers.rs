use actix_web::{web, HttpResponse};
use sqlx::PgPool;
use uuid::Uuid;
use validator::Validate;

use crate::core::auth::AuthenticatedUser;
use crate::core::errors::AppError;
use crate::core::pagination::PagedRequest;

use super::dto::CreateApiKeyRequest;
use super::service;

/// GET /api/organizations/{org_id}/api-keys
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

/// POST /api/organizations/{org_id}/api-keys
pub async fn create(
    pool: web::Data<PgPool>,
    user: AuthenticatedUser,
    path: web::Path<Uuid>,
    body: web::Json<CreateApiKeyRequest>,
) -> Result<HttpResponse, AppError> {
    body.validate()?;
    let org_id = path.into_inner();
    let response =
        service::create(pool.get_ref(), org_id, Some(user.0.sub), body.into_inner()).await?;
    Ok(HttpResponse::Created().json(response))
}

/// GET /api/organizations/{org_id}/api-keys/{key_id}
pub async fn get_by_id(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
) -> Result<HttpResponse, AppError> {
    let (org_id, key_id) = path.into_inner();
    let key = service::get_by_id(pool.get_ref(), org_id, key_id).await?;
    Ok(HttpResponse::Ok().json(key))
}

/// DELETE /api/organizations/{org_id}/api-keys/{key_id}
pub async fn delete(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
) -> Result<HttpResponse, AppError> {
    let (org_id, key_id) = path.into_inner();
    service::delete(pool.get_ref(), org_id, key_id).await?;
    Ok(HttpResponse::NoContent().finish())
}

/// POST /api/organizations/{org_id}/api-keys/{key_id}/regenerate
pub async fn regenerate(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
) -> Result<HttpResponse, AppError> {
    let (org_id, key_id) = path.into_inner();
    let response = service::regenerate(pool.get_ref(), org_id, key_id).await?;
    Ok(HttpResponse::Ok().json(response))
}

/// POST /api/v1/api-keys/{key_id}/regenerate (standalone, no org_id in path)
pub async fn regenerate_standalone(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, AppError> {
    let key_id = path.into_inner();
    let response = service::regenerate_standalone(pool.get_ref(), key_id).await?;
    Ok(HttpResponse::Ok().json(response))
}

/// POST /api/organizations/{org_id}/api-keys/{key_id}/revoke
pub async fn revoke(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
) -> Result<HttpResponse, AppError> {
    let (org_id, key_id) = path.into_inner();
    service::revoke(pool.get_ref(), org_id, key_id).await?;
    Ok(HttpResponse::NoContent().finish())
}
