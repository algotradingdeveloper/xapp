use serde::Serialize;

/// Standardised error response matching the EAF API contract.
#[derive(Debug, Serialize)]
pub struct ErrorResponse {
    pub code: String,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub details: Option<Vec<ErrorDetail>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub trace_id: Option<String>,
}

/// A single field-level error detail.
#[derive(Debug, Serialize)]
pub struct ErrorDetail {
    pub field: String,
    pub message: String,
}

/// Response returned after successful authentication.
#[derive(Debug, Serialize)]
pub struct TokenResponse {
    pub access_token: String,
    pub refresh_token: String,
    pub expires_in: i64,
    #[serde(default = "bearer")]
    pub token_type: String,
    pub mfa_required: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub mfa_token: Option<String>,
}

fn bearer() -> String {
    "Bearer".into()
}

impl TokenResponse {
    /// Convenience constructor for a standard (non-MFA) token pair.
    pub fn new(access_token: String, refresh_token: String, expires_in: i64) -> Self {
        Self {
            access_token,
            refresh_token,
            expires_in,
            token_type: "Bearer".into(),
            mfa_required: false,
            mfa_token: None,
        }
    }
}

/// Response wrapper for paginated list endpoints.
/// Re-exported from `core::pagination` for module-level convenience;
/// this type alias avoids duplication.
pub type PagedResponse<T> = crate::core::pagination::PagedResponse<T>;
