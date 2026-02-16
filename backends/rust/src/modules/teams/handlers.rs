use actix_web::{web, HttpResponse};
use sqlx::PgPool;
use uuid::Uuid;
use validator::Validate;

use crate::core::auth::AuthenticatedUser;
use crate::core::errors::AppError;
use crate::core::pagination::PagedRequest;

use super::dto::{AddTeamMemberRequest, CreateTeamRequest, UpdateTeamRequest};
use super::service;

/// GET /api/organizations/{org_id}/teams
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

/// POST /api/organizations/{org_id}/teams
pub async fn create(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<Uuid>,
    body: web::Json<CreateTeamRequest>,
) -> Result<HttpResponse, AppError> {
    body.validate()?;
    let org_id = path.into_inner();
    let team = service::create(pool.get_ref(), org_id, body.into_inner()).await?;
    Ok(HttpResponse::Created().json(team))
}

/// GET /api/organizations/{org_id}/teams/{team_id}
pub async fn get_by_id(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
) -> Result<HttpResponse, AppError> {
    let (org_id, team_id) = path.into_inner();
    let team = service::get_by_id(pool.get_ref(), org_id, team_id).await?;
    Ok(HttpResponse::Ok().json(team))
}

/// PUT /api/organizations/{org_id}/teams/{team_id}
pub async fn update(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
    body: web::Json<UpdateTeamRequest>,
) -> Result<HttpResponse, AppError> {
    body.validate()?;
    let (org_id, team_id) = path.into_inner();
    let team = service::update(pool.get_ref(), org_id, team_id, body.into_inner()).await?;
    Ok(HttpResponse::Ok().json(team))
}

/// DELETE /api/organizations/{org_id}/teams/{team_id}
pub async fn delete(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
) -> Result<HttpResponse, AppError> {
    let (org_id, team_id) = path.into_inner();
    service::delete(pool.get_ref(), org_id, team_id).await?;
    Ok(HttpResponse::NoContent().finish())
}

/// GET /api/organizations/{org_id}/teams/{team_id}/members
pub async fn list_members(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
) -> Result<HttpResponse, AppError> {
    let (org_id, team_id) = path.into_inner();
    let members = service::list_members(pool.get_ref(), org_id, team_id).await?;
    Ok(HttpResponse::Ok().json(members))
}

/// POST /api/organizations/{org_id}/teams/{team_id}/members
pub async fn add_member(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid)>,
    body: web::Json<AddTeamMemberRequest>,
) -> Result<HttpResponse, AppError> {
    body.validate()?;
    let (org_id, team_id) = path.into_inner();
    service::add_member(pool.get_ref(), org_id, team_id, body.into_inner()).await?;
    Ok(HttpResponse::NoContent().finish())
}

/// DELETE /api/organizations/{org_id}/teams/{team_id}/members/{user_id}
pub async fn remove_member(
    pool: web::Data<PgPool>,
    _user: AuthenticatedUser,
    path: web::Path<(Uuid, Uuid, Uuid)>,
) -> Result<HttpResponse, AppError> {
    let (org_id, team_id, user_id) = path.into_inner();
    service::remove_member(pool.get_ref(), org_id, team_id, user_id).await?;
    Ok(HttpResponse::NoContent().finish())
}
