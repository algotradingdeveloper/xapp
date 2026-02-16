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
        // Issue a temporary MFA token containing the user ID so the verify
        // endpoint can look up the user's TOTP secret.  A production system
        // would sign this token to prevent tampering.
        return Ok(TokenResponse {
            access_token: String::new(),
            refresh_token: String::new(),
            expires_in: 0,
            token_type: "Bearer".into(),
            mfa_required: true,
            mfa_token: Some(user.id.to_string()),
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
    use totp_rs::{Algorithm, Secret, TOTP};

    let user = repository::find_user_by_id(pool, user_id)
        .await?
        .ok_or(AppError::NotFound("User not found".into()))?;

    if user.mfa_enabled {
        return Err(AppError::Conflict("MFA is already enabled".into()));
    }

    // Generate a cryptographically secure TOTP secret
    let secret = Secret::generate_secret();
    let secret_base32 = secret.to_encoded().to_string();

    let totp = TOTP::new(
        Algorithm::SHA1,
        6,      // digits
        1,      // skew (window = 1)
        30,     // step in seconds
        secret.to_bytes().map_err(|e| {
            AppError::Internal(format!("Failed to decode TOTP secret: {e}"))
        })?,
        Some("EAF".into()),
        user.email.clone(),
    )
    .map_err(|e| AppError::Internal(format!("Failed to create TOTP: {e}")))?;

    let qr_code_uri = totp.get_url();

    // Generate recovery codes
    let recovery_codes: Vec<String> = (0..8)
        .map(|_| format!("{:08x}", rand::random::<u32>()))
        .collect();

    repository::enable_mfa(pool, user_id, &secret_base32).await?;

    Ok(MfaSetupResponse {
        secret: secret_base32,
        qr_code_uri,
        recovery_codes,
    })
}

/// Verify a TOTP code against the user's stored MFA secret.
pub async fn verify_mfa(
    pool: &PgPool,
    user_id: Uuid,
    code: &str,
    jwt_config: &JwtConfig,
) -> Result<TokenResponse, AppError> {
    use totp_rs::{Algorithm, Secret, TOTP};

    let user = repository::find_user_by_id(pool, user_id)
        .await?
        .ok_or(AppError::NotFound("User not found".into()))?;

    let secret_base32 = user
        .mfa_secret
        .as_deref()
        .ok_or(AppError::MfaInvalid)?;

    let secret = Secret::Encoded(secret_base32.to_string());
    let secret_bytes = secret.to_bytes().map_err(|e| {
        AppError::Internal(format!("Failed to decode TOTP secret: {e}"))
    })?;

    let totp = TOTP::new(
        Algorithm::SHA1,
        6,      // digits
        1,      // skew (window = 1)
        30,     // step in seconds
        secret_bytes,
        Some("EAF".into()),
        user.email.clone(),
    )
    .map_err(|e| AppError::Internal(format!("Failed to create TOTP: {e}")))?;

    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_err(|e| AppError::Internal(format!("System time error: {e}")))?
        .as_secs();

    if !totp.check(code, now) {
        return Err(AppError::MfaInvalid);
    }

    issue_tokens(pool, &user, jwt_config).await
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

/// SHA-256 hex digest used for refresh-token hashing.
fn sha256_hex(input: &str) -> String {
    use sha2::{Sha256, Digest};
    let mut hasher = Sha256::new();
    hasher.update(input.as_bytes());
    let result = hasher.finalize();
    hex_encode(&result)
}

/// Encode a byte slice as a lowercase hex string.
fn hex_encode(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{:02x}", b)).collect()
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
