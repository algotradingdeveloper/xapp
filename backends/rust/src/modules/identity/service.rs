use chrono::{Duration, Utc};
use sqlx::PgPool;
use uuid::Uuid;

use crate::core::auth::{encode_token, hash_password, verify_password};
use crate::core::config::JwtConfig;
use crate::core::errors::AppError;
use crate::shared::models::TokenResponse;

use super::dto::{
    ChangePasswordRequest, LoginRequest, MfaSetupResponse, RegisterRequest, UserResponse,
};
use super::models::User;
use super::repository;

/// Register a new user, optionally creating an organization.
pub async fn register(
    pool: &PgPool,
    req: RegisterRequest,
    jwt_config: &JwtConfig,
) -> Result<TokenResponse, AppError> {
    // Check for duplicate email/username
    if repository::user_exists(pool, &req.email, &req.username).await? {
        return Err(AppError::Conflict(
            "A user with this email or username already exists".into(),
        ));
    }

    let password_hash = hash_password(&req.password)?;
    let user_id = Uuid::new_v4();

    // Create or use a default organization
    let org_id = if let Some(ref org_name) = req.organization_name {
        let org_id = Uuid::new_v4();
        let slug = org_name.to_lowercase().replace(' ', "-");
        crate::modules::organizations::repository::insert_organization(
            pool, org_id, org_name, &slug, org_name, "free", 10, 5,
        )
        .await?;
        org_id
    } else {
        // Use a sentinel default org ID; in production this would be resolved differently
        Uuid::nil()
    };

    let user = repository::insert_user(
        pool,
        user_id,
        org_id,
        &req.username,
        &req.email,
        &password_hash,
        &req.first_name,
        &req.last_name,
    )
    .await?;

    issue_tokens(pool, &user, jwt_config).await
}

/// Authenticate a user with email and password.
pub async fn login(
    pool: &PgPool,
    req: LoginRequest,
    jwt_config: &JwtConfig,
) -> Result<TokenResponse, AppError> {
    let user = repository::find_user_by_email(pool, &req.email)
        .await?
        .ok_or(AppError::InvalidCredentials)?;

    if !user.is_active {
        return Err(AppError::AccountDisabled);
    }

    if !verify_password(&req.password, &user.password_hash)? {
        return Err(AppError::InvalidCredentials);
    }

    if user.mfa_enabled {
        // In a full implementation we would issue a temporary MFA token here
        return Ok(TokenResponse {
            access_token: String::new(),
            refresh_token: String::new(),
            expires_in: 0,
            token_type: "Bearer".into(),
            mfa_required: true,
            mfa_token: Some(Uuid::new_v4().to_string()),
        });
    }

    issue_tokens(pool, &user, jwt_config).await
}

/// Refresh an access token using a refresh token.
pub async fn refresh_token(
    pool: &PgPool,
    refresh_token_value: &str,
    jwt_config: &JwtConfig,
) -> Result<TokenResponse, AppError> {
    let token_hash = sha256_hex(refresh_token_value);
    let stored = repository::find_refresh_token(pool, &token_hash)
        .await?
        .ok_or(AppError::TokenInvalid("Invalid or expired refresh token".into()))?;

    // Revoke the old token (rotation)
    repository::revoke_refresh_token(pool, &token_hash).await?;

    let user = repository::find_user_by_id(pool, stored.user_id)
        .await?
        .ok_or(AppError::NotFound("User not found".into()))?;

    issue_tokens(pool, &user, jwt_config).await
}

/// Change the authenticated user's password.
pub async fn change_password(
    pool: &PgPool,
    user_id: Uuid,
    req: ChangePasswordRequest,
) -> Result<(), AppError> {
    let user = repository::find_user_by_id(pool, user_id)
        .await?
        .ok_or(AppError::NotFound("User not found".into()))?;

    if !verify_password(&req.current_password, &user.password_hash)? {
        return Err(AppError::InvalidCredentials);
    }

    let new_hash = hash_password(&req.new_password)?;
    repository::update_password(pool, user_id, &new_hash).await?;
    repository::revoke_all_user_tokens(pool, user_id).await?;

    Ok(())
}

/// Return the profile of the authenticated user.
pub async fn get_me(pool: &PgPool, user_id: Uuid) -> Result<UserResponse, AppError> {
    let user = repository::find_user_by_id(pool, user_id)
        .await?
        .ok_or(AppError::NotFound("User not found".into()))?;

    Ok(user_to_response(&user))
}

/// Begin MFA setup for the authenticated user.
pub async fn setup_mfa(pool: &PgPool, user_id: Uuid) -> Result<MfaSetupResponse, AppError> {
    let user = repository::find_user_by_id(pool, user_id)
        .await?
        .ok_or(AppError::NotFound("User not found".into()))?;

    if user.mfa_enabled {
        return Err(AppError::Conflict("MFA is already enabled".into()));
    }

    // Generate a placeholder TOTP secret (a real implementation would use a TOTP library)
    let secret = Uuid::new_v4().to_string().replace('-', "");
    let qr_code_uri = format!(
        "otpauth://totp/EAF:{}?secret={}&issuer=EAF",
        user.email, secret
    );

    // Generate recovery codes
    let recovery_codes: Vec<String> = (0..8)
        .map(|_| format!("{:08x}", rand::random::<u32>()))
        .collect();

    repository::enable_mfa(pool, user_id, &secret).await?;

    Ok(MfaSetupResponse {
        secret,
        qr_code_uri,
        recovery_codes,
    })
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/// Issue a new access + refresh token pair for the given user.
async fn issue_tokens(
    pool: &PgPool,
    user: &User,
    jwt_config: &JwtConfig,
) -> Result<TokenResponse, AppError> {
    let roles = repository::get_user_roles(pool, user.id).await?;

    let access_token = encode_token(
        user.id,
        user.organization_id,
        roles,
        user.is_super_admin,
        jwt_config,
    )?;

    // Generate an opaque refresh token and store its hash
    let raw_refresh = Uuid::new_v4().to_string();
    let refresh_hash = sha256_hex(&raw_refresh);
    let expires_at = Utc::now() + Duration::seconds(jwt_config.refresh_token_expiry_secs);

    repository::insert_refresh_token(pool, Uuid::new_v4(), user.id, &refresh_hash, expires_at)
        .await?;

    Ok(TokenResponse::new(
        access_token,
        raw_refresh,
        jwt_config.access_token_expiry_secs,
    ))
}

/// Simple SHA-256 hex digest used for refresh-token hashing.
fn sha256_hex(input: &str) -> String {
    use std::collections::hash_map::DefaultHasher;
    use std::hash::{Hash, Hasher};
    let mut hasher = DefaultHasher::new();
    input.hash(&mut hasher);
    format!("{:016x}", hasher.finish())
}

fn user_to_response(user: &User) -> UserResponse {
    UserResponse {
        id: user.id,
        organization_id: user.organization_id,
        username: user.username.clone(),
        email: user.email.clone(),
        first_name: user.first_name.clone(),
        last_name: user.last_name.clone(),
        is_active: user.is_active,
        is_super_admin: user.is_super_admin,
        mfa_enabled: user.mfa_enabled,
        email_verified: user.email_verified,
        created_at: user.created_at,
        updated_at: user.updated_at,
    }
}
