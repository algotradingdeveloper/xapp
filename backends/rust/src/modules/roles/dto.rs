use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;
use validator::Validate;

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

#[derive(Debug, Deserialize, Validate)]
pub struct CreateRoleRequest {
    #[validate(length(
        min = 2,
        max = 100,
        message = "Role name must be 2-100 characters"
    ))]
    #[validate(regex(
        path = *ROLE_NAME_RE,
        message = "Role name must contain only letters, numbers, underscores, and hyphens"
    ))]
    pub name: String,

    #[validate(length(
        min = 2,
        max = 200,
        message = "Display name must be 2-200 characters"
    ))]
    pub display_name: String,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateRoleRequest {
    #[validate(length(
        min = 2,
        max = 100,
        message = "Role name must be 2-100 characters"
    ))]
    pub name: Option<String>,

    #[validate(length(
        min = 2,
        max = 200,
        message = "Display name must be 2-200 characters"
    ))]
    pub display_name: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct AssignPermissionRequest {
    pub permission_id: Uuid,
}

use std::sync::LazyLock;
static ROLE_NAME_RE: LazyLock<regex::Regex> =
    LazyLock::new(|| regex::Regex::new(r"^[a-zA-Z0-9_-]+$").unwrap());

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize)]
pub struct RoleResponse {
    pub id: Uuid,
    pub organization_id: Option<Uuid>,
    pub name: String,
    pub display_name: String,
    pub is_system: bool,
    pub permissions: Option<Vec<PermissionResponse>>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct PermissionResponse {
    pub id: Uuid,
    pub name: String,
    pub display_name: String,
    pub module: String,
    pub is_system: bool,
}
