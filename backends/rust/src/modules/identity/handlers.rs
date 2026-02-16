use actix_web::{web, HttpResponse};
use sqlx::PgPool;
use validator::Validate;

use crate::core::auth::AuthenticatedUser;
use crate::core::config::JwtConfig;
use crate::core::errors::AppError;

use super::dto::{
    ChangePasswordRequest, ForgotPasswordRequest, LoginRequest, MfaVerifyRequest,
    RefreshTokenRequest, RegisterRequest, ResetPasswordRequest,
};
use super::service;

/// POST /api/auth/register
pub async fn register(
    pool: web::Data<PgPool>,
    jwt_config: web::Data<JwtConfig>,
    body: web::Json<RegisterRequest>,
) -> Result<HttpResponse, AppError> {
    body.validate()?;
    let token = service::register(pool.get_ref(), body.into_inner(), jwt_config.get_ref()).await?;
    Ok(HttpResponse::Created().json(token))
}

/// POST /api/auth/login
pub async fn login(
    pool: web::Data<PgPool>,
    jwt_config: web::Data<JwtConfig>,
    body: web::Json<LoginRequest>,
) -> Result<HttpResponse, AppError> {
    body.validate()?;
    let token = service::login(pool.get_ref(), body.into_inner(), jwt_config.get_ref()).await?;
    Ok(HttpResponse::Ok().json(token))
}

/// POST /api/auth/refresh
pub async fn refresh_token(
    pool: web::Data<PgPool>,
    jwt_config: web::Data<JwtConfig>,
    body: web::Json<RefreshTokenRequest>,
) -> Result<HttpResponse, AppError> {
    body.validate()?;
    let token =
        service::refresh_token(pool.get_ref(), &body.refresh_token, jwt_config.get_ref()).await?;
    Ok(HttpResponse::Ok().json(token))
}

/// POST /api/auth/logout
pub async fn logout(
    pool: web::Data<PgPool>,
    user: AuthenticatedUser,
) -> Result<HttpResponse, AppError> {
    crate::modules::identity::repository::revoke_all_user_tokens(pool.get_ref(), user.0.sub)
        .await?;
    Ok(HttpResponse::NoContent().finish())
}

/// POST /api/auth/forgot-password
pub async fn forgot_password(
    _pool: web::Data<PgPool>,
    body: web::Json<ForgotPasswordRequest>,
) -> Result<HttpResponse, AppError> {
    body.validate()?;
    // In production, send a password reset email. We always return 200 to avoid
    // leaking whether the email exists.
    tracing::info!(email = %body.email, "Password reset requested");
    Ok(HttpResponse::Ok().json(serde_json::json!({
        "message": "If the email exists, a password reset link has been sent"
    })))
}

/// POST /api/auth/reset-password
pub async fn reset_password(
    _pool: web::Data<PgPool>,
    body: web::Json<ResetPasswordRequest>,
) -> Result<HttpResponse, AppError> {
    body.validate()?;
    // In production, validate the token and update the password.
    tracing::info!("Password reset attempted");
    Ok(HttpResponse::Ok().json(serde_json::json!({
        "message": "Password has been reset successfully"
    })))
}

/// POST /api/auth/change-password
pub async fn change_password(
    pool: web::Data<PgPool>,
    user: AuthenticatedUser,
    body: web::Json<ChangePasswordRequest>,
) -> Result<HttpResponse, AppError> {
    body.validate()?;
    service::change_password(pool.get_ref(), user.0.sub, body.into_inner()).await?;
    Ok(HttpResponse::Ok().json(serde_json::json!({
        "message": "Password changed successfully"
    })))
}

/// GET /api/auth/me
pub async fn me(
    pool: web::Data<PgPool>,
    user: AuthenticatedUser,
) -> Result<HttpResponse, AppError> {
    let profile = service::get_me(pool.get_ref(), user.0.sub).await?;
    Ok(HttpResponse::Ok().json(profile))
}

/// POST /api/auth/mfa/setup
pub async fn mfa_setup(
    pool: web::Data<PgPool>,
    user: AuthenticatedUser,
) -> Result<HttpResponse, AppError> {
    let response = service::setup_mfa(pool.get_ref(), user.0.sub).await?;
    Ok(HttpResponse::Ok().json(response))
}

/// POST /api/auth/mfa/verify
pub async fn mfa_verify(
    pool: web::Data<PgPool>,
    jwt_config: web::Data<JwtConfig>,
    body: web::Json<MfaVerifyRequest>,
) -> Result<HttpResponse, AppError> {
    body.validate()?;

    // Parse the MFA token to extract the user ID.
    // In the login flow, mfa_token is issued as a UUID string representing the
    // user who needs to complete MFA. A production system would use a signed
    // temporary token; here we parse the embedded user ID.
    let user_id: uuid::Uuid = body
        .mfa_token
        .parse()
        .map_err(|_| AppError::TokenInvalid("Invalid MFA token".into()))?;

    let token = service::verify_mfa(
        pool.get_ref(),
        user_id,
        &body.code,
        jwt_config.get_ref(),
    )
    .await?;

    Ok(HttpResponse::Ok().json(token))
}
