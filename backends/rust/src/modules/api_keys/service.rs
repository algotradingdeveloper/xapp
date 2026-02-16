use sqlx::PgPool;
use uuid::Uuid;

use crate::core::errors::AppError;
use crate::core::pagination::{PagedRequest, PagedResponse};

use super::dto::{ApiKeyResponse, CreateApiKeyRequest, CreateApiKeyResponse, RegenerateApiKeyResponse};
use super::models::ApiKey;
use super::repository;

/// List API keys for an organization.
pub async fn list(
    pool: &PgPool,
    org_id: Uuid,
    params: PagedRequest,
) -> Result<PagedResponse<ApiKeyResponse>, AppError> {
    let (items, total) = repository::list_api_keys(
        pool,
        org_id,
        params.limit(),
        params.offset(),
        params.search.as_deref(),
    )
    .await?;

    let responses: Vec<ApiKeyResponse> = items.iter().map(key_to_response).collect();
    Ok(PagedResponse::new(
        responses,
        params.page.max(1),
        params.limit(),
        total,
    ))
}

/// Get a single API key by ID.
pub async fn get_by_id(
    pool: &PgPool,
    org_id: Uuid,
    key_id: Uuid,
) -> Result<ApiKeyResponse, AppError> {
    let key = repository::find_by_id(pool, org_id, key_id)
        .await?
        .ok_or_else(|| AppError::NotFound("API key not found".into()))?;
    Ok(key_to_response(&key))
}

/// Create a new API key. Returns the full key value exactly once.
pub async fn create(
    pool: &PgPool,
    org_id: Uuid,
    user_id: Option<Uuid>,
    req: CreateApiKeyRequest,
) -> Result<CreateApiKeyResponse, AppError> {
    // Generate a random API key
    let raw_key = format!("eaf_{}", Uuid::new_v4().to_string().replace('-', ""));
    let key_prefix = raw_key[..12].to_string();

    // Hash the key for storage
    let key_hash = sha256_hex(&raw_key);

    let scopes_json = serde_json::to_value(&req.scopes)
        .map_err(|e| AppError::Internal(format!("Scope serialization error: {e}")))?;

    let stored = repository::insert_api_key(
        pool,
        Uuid::new_v4(),
        org_id,
        user_id,
        &req.name,
        &key_hash,
        &key_prefix,
        &scopes_json,
        req.expires_at,
    )
    .await?;

    Ok(CreateApiKeyResponse {
        id: stored.id,
        name: stored.name,
        key: raw_key,
        key_prefix,
        scopes: req.scopes,
        expires_at: stored.expires_at,
    })
}

/// Delete an API key.
pub async fn delete(pool: &PgPool, org_id: Uuid, key_id: Uuid) -> Result<(), AppError> {
    repository::delete_api_key(pool, org_id, key_id).await
}

/// Regenerate an API key -- creates a new key value, hashes and stores it.
/// The new raw key is returned exactly once.
pub async fn regenerate(
    pool: &PgPool,
    org_id: Uuid,
    key_id: Uuid,
) -> Result<RegenerateApiKeyResponse, AppError> {
    // Ensure the key exists
    let existing = repository::find_by_id(pool, org_id, key_id)
        .await?
        .ok_or_else(|| AppError::NotFound("API key not found".into()))?;

    // Generate a new raw key
    let raw_key = format!("eaf_{}", Uuid::new_v4().to_string().replace('-', ""));
    let key_prefix = raw_key[..12].to_string();
    let key_hash = sha256_hex(&raw_key);

    // Update in DB
    let _updated =
        repository::regenerate_api_key(pool, org_id, key_id, &key_hash, &key_prefix).await?;

    let scopes: Vec<String> =
        serde_json::from_value(existing.scopes.clone()).unwrap_or_default();

    Ok(RegenerateApiKeyResponse {
        id: existing.id,
        name: existing.name,
        key: raw_key,
        key_prefix,
        scopes,
        expires_at: existing.expires_at,
    })
}

/// Regenerate an API key by ID (standalone -- discovers org_id from stored key).
pub async fn regenerate_standalone(
    pool: &PgPool,
    key_id: Uuid,
) -> Result<RegenerateApiKeyResponse, AppError> {
    let existing = repository::find_by_id_any_org(pool, key_id)
        .await?
        .ok_or_else(|| AppError::NotFound("API key not found".into()))?;

    regenerate(pool, existing.organization_id, key_id).await
}

/// Revoke an API key without deleting it.
pub async fn revoke(pool: &PgPool, org_id: Uuid, key_id: Uuid) -> Result<(), AppError> {
    repository::revoke_api_key(pool, org_id, key_id).await
}

fn key_to_response(k: &ApiKey) -> ApiKeyResponse {
    let scopes: Vec<String> = serde_json::from_value(k.scopes.clone()).unwrap_or_default();
    ApiKeyResponse {
        id: k.id,
        organization_id: k.organization_id,
        user_id: k.user_id,
        name: k.name.clone(),
        key_prefix: k.key_prefix.clone(),
        scopes,
        expires_at: k.expires_at,
        is_active: k.is_active,
        created_at: k.created_at,
    }
}

/// SHA-256 hex digest for key hashing.
fn sha256_hex(input: &str) -> String {
    use sha2::{Sha256, Digest};
    let mut hasher = Sha256::new();
    hasher.update(input.as_bytes());
    let result = hasher.finalize();
    result.iter().map(|b| format!("{:02x}", b)).collect()
}
