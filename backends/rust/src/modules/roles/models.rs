use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

/// Database model for a role.
#[derive(Debug, Clone, FromRow, Serialize, Deserialize)]
pub struct Role {
    pub id: Uuid,
    pub organization_id: Option<Uuid>,
    pub name: String,
    pub display_name: String,
    pub is_system: bool,
    pub created_at: DateTime<Utc>,
}

/// Database model for a permission.
#[derive(Debug, Clone, FromRow, Serialize, Deserialize)]
pub struct Permission {
    pub id: Uuid,
    pub name: String,
    pub display_name: String,
    pub module: String,
    pub is_system: bool,
}
