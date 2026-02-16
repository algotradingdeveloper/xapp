use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

/// Database model for an organization (tenant).
#[derive(Debug, Clone, FromRow, Serialize, Deserialize)]
pub struct Organization {
    pub id: Uuid,
    pub name: String,
    pub slug: String,
    pub display_name: String,
    pub is_active: bool,
    pub subscription_tier: String,
    pub max_users: i32,
    pub max_teams: i32,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}
