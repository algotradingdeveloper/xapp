use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;
use validator::Validate;

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

#[derive(Debug, Deserialize, Validate)]
pub struct CreateOrganizationRequest {
    #[validate(length(min = 2, max = 200, message = "Name must be 2-200 characters"))]
    pub name: String,

    #[validate(
        length(min = 2, max = 200, message = "Slug must be 2-200 characters"),
        regex(
            path = *SLUG_RE,
            message = "Slug must contain only lowercase letters, numbers, and hyphens"
        )
    )]
    pub slug: String,

    #[validate(length(min = 2, max = 200, message = "Display name must be 2-200 characters"))]
    pub display_name: String,

    pub subscription_tier: Option<String>,

    #[validate(range(min = 1, max = 100_000, message = "Max users must be 1-100000"))]
    pub max_users: Option<i32>,

    #[validate(range(min = 1, max = 10_000, message = "Max teams must be 1-10000"))]
    pub max_teams: Option<i32>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateOrganizationRequest {
    #[validate(length(min = 2, max = 200, message = "Name must be 2-200 characters"))]
    pub name: Option<String>,

    #[validate(length(min = 2, max = 200, message = "Display name must be 2-200 characters"))]
    pub display_name: Option<String>,

    pub subscription_tier: Option<String>,

    #[validate(range(min = 1, max = 100_000, message = "Max users must be 1-100000"))]
    pub max_users: Option<i32>,

    #[validate(range(min = 1, max = 10_000, message = "Max teams must be 1-10000"))]
    pub max_teams: Option<i32>,
}

/// PATCH request -- same as update but used for partial updates.
pub type PatchOrganizationRequest = UpdateOrganizationRequest;

lazy_static_slug_regex!();

// We use a simple `once_cell` approach for the regex since `validator` requires
// a `&'static Regex`. This is the idiomatic pattern for validator crate v0.18+.
use std::sync::LazyLock;
static SLUG_RE: LazyLock<regex::Regex> =
    LazyLock::new(|| regex::Regex::new(r"^[a-z0-9]+(?:-[a-z0-9]+)*$").unwrap());

// Suppress the unused macro warning -- the macro below is intentionally empty
// because we use LazyLock directly above.
macro_rules! lazy_static_slug_regex {
    () => {};
}

// ---------------------------------------------------------------------------
// Response
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize)]
pub struct OrganizationResponse {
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
