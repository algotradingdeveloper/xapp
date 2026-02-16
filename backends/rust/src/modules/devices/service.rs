use sqlx::PgPool;
use uuid::Uuid;

use crate::core::errors::AppError;
use crate::core::pagination::{PagedRequest, PagedResponse};

use super::dto::{CreateDeviceRequest, DeviceResponse, UpdateDeviceRequest};
use super::models::Device;
use super::repository;

/// List devices with pagination.
pub async fn list(
    pool: &PgPool,
    org_id: Uuid,
    params: PagedRequest,
) -> Result<PagedResponse<DeviceResponse>, AppError> {
    let (items, total) = repository::list_devices(
        pool,
        org_id,
        params.limit(),
        params.offset(),
        params.search.as_deref(),
    )
    .await?;

    let responses: Vec<DeviceResponse> = items.iter().map(device_to_response).collect();
    Ok(PagedResponse::new(
        responses,
        params.page.max(1),
        params.limit(),
        total,
    ))
}

/// Get a single device by ID.
pub async fn get_by_id(
    pool: &PgPool,
    org_id: Uuid,
    device_id: Uuid,
) -> Result<DeviceResponse, AppError> {
    let device = repository::find_by_id(pool, org_id, device_id)
        .await?
        .ok_or_else(|| AppError::NotFound("Device not found".into()))?;
    Ok(device_to_response(&device))
}

/// Register a new device.
pub async fn create(
    pool: &PgPool,
    org_id: Uuid,
    user_id: Option<Uuid>,
    req: CreateDeviceRequest,
) -> Result<DeviceResponse, AppError> {
    let device = repository::insert_device(
        pool,
        Uuid::new_v4(),
        org_id,
        user_id,
        &req.name,
        &req.device_type,
        &req.platform,
        &req.device_identifier,
        req.metadata.as_ref(),
    )
    .await?;

    Ok(device_to_response(&device))
}

/// Update an existing device.
pub async fn update(
    pool: &PgPool,
    org_id: Uuid,
    device_id: Uuid,
    req: UpdateDeviceRequest,
) -> Result<DeviceResponse, AppError> {
    repository::find_by_id(pool, org_id, device_id)
        .await?
        .ok_or_else(|| AppError::NotFound("Device not found".into()))?;

    let device = repository::update_device(
        pool,
        org_id,
        device_id,
        req.name.as_deref(),
        req.metadata.as_ref(),
    )
    .await?;

    Ok(device_to_response(&device))
}

/// Delete a device.
pub async fn delete(pool: &PgPool, org_id: Uuid, device_id: Uuid) -> Result<(), AppError> {
    repository::delete_device(pool, org_id, device_id).await
}

/// Mark a device as trusted.
pub async fn trust(
    pool: &PgPool,
    org_id: Uuid,
    device_id: Uuid,
) -> Result<DeviceResponse, AppError> {
    let device = repository::set_trusted(pool, org_id, device_id, true).await?;
    Ok(device_to_response(&device))
}

/// Mark a device as untrusted.
pub async fn untrust(
    pool: &PgPool,
    org_id: Uuid,
    device_id: Uuid,
) -> Result<DeviceResponse, AppError> {
    let device = repository::set_trusted(pool, org_id, device_id, false).await?;
    Ok(device_to_response(&device))
}

fn device_to_response(d: &Device) -> DeviceResponse {
    DeviceResponse {
        id: d.id,
        organization_id: d.organization_id,
        user_id: d.user_id,
        name: d.name.clone(),
        device_type: d.device_type.clone(),
        platform: d.platform.clone(),
        device_identifier: d.device_identifier.clone(),
        is_trusted: d.is_trusted,
        last_seen_at: d.last_seen_at,
        metadata: d.metadata.clone(),
        created_at: d.created_at,
        updated_at: d.updated_at,
    }
}
