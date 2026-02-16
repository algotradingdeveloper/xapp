use actix_web::{dev::ServiceRequest, Error, HttpMessage};
use argon2::{
    password_hash::{rand_core::OsRng, SaltString},
    Argon2, PasswordHash, PasswordHasher, PasswordVerifier,
};
use chrono::{Duration, Utc};
use jsonwebtoken::{decode, encode, DecodingKey, EncodingKey, Header, Validation};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use super::config::JwtConfig;
use super::errors::AppError;

// ---------------------------------------------------------------------------
// JWT Claims
// ---------------------------------------------------------------------------

/// Claims embedded in every access token issued by the platform.
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Claims {
    /// Subject (user ID).
    pub sub: Uuid,
    /// Organization ID the user belongs to.
    pub org_id: Uuid,
    /// Roles assigned to the user (e.g. `["org_admin"]`).
    pub roles: Vec<String>,
    /// Whether the user is a platform super-admin.
    pub is_super_admin: bool,
    /// Token issuer.
    pub iss: String,
    /// Token audience.
    pub aud: String,
    /// Issued-at timestamp (Unix epoch seconds).
    pub iat: i64,
    /// Expiration timestamp (Unix epoch seconds).
    pub exp: i64,
    /// Unique token identifier for revocation tracking.
    pub jti: String,
}

// ---------------------------------------------------------------------------
// Token helpers
// ---------------------------------------------------------------------------

/// Encode a new JWT access token for the given user.
pub fn encode_token(
    user_id: Uuid,
    org_id: Uuid,
    roles: Vec<String>,
    is_super_admin: bool,
    cfg: &JwtConfig,
) -> Result<String, AppError> {
    let now = Utc::now();
    let claims = Claims {
        sub: user_id,
        org_id,
        roles,
        is_super_admin,
        iss: cfg.issuer.clone(),
        aud: cfg.audience.clone(),
        iat: now.timestamp(),
        exp: (now + Duration::seconds(cfg.access_token_expiry_secs)).timestamp(),
        jti: Uuid::new_v4().to_string(),
    };

    encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(cfg.secret.as_bytes()),
    )
    .map_err(|e| AppError::Internal(format!("Failed to encode JWT: {e}")))
}

/// Decode and validate a JWT access token, returning the embedded claims.
pub fn decode_token(token: &str, cfg: &JwtConfig) -> Result<Claims, AppError> {
    let mut validation = Validation::default();
    validation.set_issuer(&[&cfg.issuer]);
    validation.set_audience(&[&cfg.audience]);

    let data = decode::<Claims>(
        token,
        &DecodingKey::from_secret(cfg.secret.as_bytes()),
        &validation,
    )
    .map_err(|e| match e.kind() {
        jsonwebtoken::errors::ErrorKind::ExpiredSignature => AppError::TokenExpired,
        _ => AppError::TokenInvalid(format!("Invalid token: {e}")),
    })?;

    Ok(data.claims)
}

// ---------------------------------------------------------------------------
// Password hashing
// ---------------------------------------------------------------------------

/// Hash a plain-text password using Argon2id.
pub fn hash_password(password: &str) -> Result<String, AppError> {
    let salt = SaltString::generate(&mut OsRng);
    let argon2 = Argon2::default();
    let hash = argon2
        .hash_password(password.as_bytes(), &salt)
        .map_err(|e| AppError::Internal(format!("Password hashing failed: {e}")))?;
    Ok(hash.to_string())
}

/// Verify a plain-text password against a stored Argon2 hash.
pub fn verify_password(password: &str, hash: &str) -> Result<bool, AppError> {
    let parsed = PasswordHash::new(hash)
        .map_err(|e| AppError::Internal(format!("Invalid password hash format: {e}")))?;
    Ok(Argon2::default()
        .verify_password(password.as_bytes(), &parsed)
        .is_ok())
}

// ---------------------------------------------------------------------------
// Actix-web middleware / extractor for JWT auth
// ---------------------------------------------------------------------------

/// Extract and validate the Bearer token from an incoming request, inserting
/// the decoded [`Claims`] into the request extensions so downstream handlers
/// can access them via `req.extensions().get::<Claims>()`.
pub fn extract_claims(req: &ServiceRequest, cfg: &JwtConfig) -> Result<Claims, AppError> {
    let auth_header = req
        .headers()
        .get("Authorization")
        .and_then(|v| v.to_str().ok())
        .ok_or(AppError::Unauthorized(
            "Missing Authorization header".into(),
        ))?;

    let token = auth_header.strip_prefix("Bearer ").ok_or(AppError::Unauthorized(
        "Authorization header must use Bearer scheme".into(),
    ))?;

    decode_token(token, cfg)
}

/// A simple extractor that retrieves [`Claims`] previously inserted by the
/// JWT middleware. Use this as an Actix handler parameter.
pub struct AuthenticatedUser(pub Claims);

impl actix_web::FromRequest for AuthenticatedUser {
    type Error = Error;
    type Future = std::future::Ready<Result<Self, Self::Error>>;

    fn from_request(
        req: &actix_web::HttpRequest,
        _payload: &mut actix_web::dev::Payload,
    ) -> Self::Future {
        let result = req
            .extensions()
            .get::<Claims>()
            .cloned()
            .map(AuthenticatedUser)
            .ok_or_else(|| {
                AppError::Unauthorized("Authentication required".into()).into()
            });
        std::future::ready(result)
    }
}

// ---------------------------------------------------------------------------
// JWT guard middleware
// ---------------------------------------------------------------------------

use actix_web::dev::{forward_ready, Service, ServiceResponse, Transform};
use std::future::{ready, Future, Ready};
use std::pin::Pin;
use std::sync::Arc;

/// Actix-web middleware that validates the JWT Bearer token on every request
/// and injects the decoded [`Claims`] into request extensions.
///
/// Routes that should be publicly accessible must be excluded before this
/// middleware is applied (e.g. by scoping).
pub struct JwtMiddleware {
    pub jwt_config: Arc<JwtConfig>,
}

impl<S, B> Transform<S, ServiceRequest> for JwtMiddleware
where
    S: Service<ServiceRequest, Response = ServiceResponse<B>, Error = Error> + 'static,
    B: 'static,
{
    type Response = ServiceResponse<B>;
    type Error = Error;
    type Transform = JwtMiddlewareService<S>;
    type InitError = ();
    type Future = Ready<Result<Self::Transform, Self::InitError>>;

    fn new_transform(&self, service: S) -> Self::Future {
        ready(Ok(JwtMiddlewareService {
            service,
            jwt_config: self.jwt_config.clone(),
        }))
    }
}

pub struct JwtMiddlewareService<S> {
    service: S,
    jwt_config: Arc<JwtConfig>,
}

impl<S, B> Service<ServiceRequest> for JwtMiddlewareService<S>
where
    S: Service<ServiceRequest, Response = ServiceResponse<B>, Error = Error> + 'static,
    B: 'static,
{
    type Response = ServiceResponse<B>;
    type Error = Error;
    type Future = Pin<Box<dyn Future<Output = Result<Self::Response, Self::Error>>>>;

    forward_ready!(service);

    fn call(&self, req: ServiceRequest) -> Self::Future {
        let jwt_config = self.jwt_config.clone();

        match extract_claims(&req, &jwt_config) {
            Ok(claims) => {
                req.extensions_mut().insert(claims);
                let fut = self.service.call(req);
                Box::pin(async move { fut.await })
            }
            Err(e) => Box::pin(async move { Err(e.into()) }),
        }
    }
}
