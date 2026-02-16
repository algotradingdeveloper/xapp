use actix_web::{HttpResponse, ResponseError};
use serde::Serialize;
use std::fmt;

/// Unified application error type. Each variant maps to a well-known HTTP
/// status code and error code string that clients can match on.
#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("Validation failed: {0}")]
    Validation(String),

    #[error("Validation failed")]
    ValidationFields(Vec<FieldError>),

    #[error("Not found: {0}")]
    NotFound(String),

    #[error("Conflict: {0}")]
    Conflict(String),

    #[error("Unauthorized: {0}")]
    Unauthorized(String),

    #[error("Invalid credentials")]
    InvalidCredentials,

    #[error("Account locked")]
    AccountLocked,

    #[error("Account disabled")]
    AccountDisabled,

    #[error("Forbidden: {0}")]
    Forbidden(String),

    #[error("MFA required")]
    MfaRequired,

    #[error("MFA invalid")]
    MfaInvalid,

    #[error("Token expired")]
    TokenExpired,

    #[error("Token invalid: {0}")]
    TokenInvalid(String),

    #[error("Rate limit exceeded")]
    RateLimitExceeded,

    #[error("Internal error: {0}")]
    Internal(String),

    #[error("Service unavailable")]
    ServiceUnavailable,

    #[error("Database error: {0}")]
    Database(#[from] sqlx::Error),
}

/// A single field-level validation error included in the `details` array of
/// an error response.
#[derive(Debug, Clone, Serialize)]
pub struct FieldError {
    pub field: String,
    pub message: String,
}

/// Standardised JSON error response body.
#[derive(Serialize)]
pub struct ErrorResponse {
    pub code: &'static str,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub details: Option<Vec<FieldError>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub trace_id: Option<String>,
}

impl fmt::Display for ErrorResponse {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}: {}", self.code, self.message)
    }
}

impl ResponseError for AppError {
    fn error_response(&self) -> HttpResponse {
        let (status, code, message, details) = match self {
            AppError::Validation(msg) => (
                actix_web::http::StatusCode::BAD_REQUEST,
                "VALIDATION_FAILED",
                msg.clone(),
                None,
            ),
            AppError::ValidationFields(fields) => (
                actix_web::http::StatusCode::BAD_REQUEST,
                "VALIDATION_FAILED",
                "One or more fields failed validation".into(),
                Some(fields.clone()),
            ),
            AppError::NotFound(msg) => (
                actix_web::http::StatusCode::NOT_FOUND,
                "NOT_FOUND",
                msg.clone(),
                None,
            ),
            AppError::Conflict(msg) => (
                actix_web::http::StatusCode::CONFLICT,
                "CONFLICT",
                msg.clone(),
                None,
            ),
            AppError::Unauthorized(msg) => (
                actix_web::http::StatusCode::UNAUTHORIZED,
                "UNAUTHORIZED",
                msg.clone(),
                None,
            ),
            AppError::InvalidCredentials => (
                actix_web::http::StatusCode::UNAUTHORIZED,
                "INVALID_CREDENTIALS",
                "The provided credentials are invalid".into(),
                None,
            ),
            AppError::AccountLocked => (
                actix_web::http::StatusCode::FORBIDDEN,
                "ACCOUNT_LOCKED",
                "Account has been locked due to too many failed attempts".into(),
                None,
            ),
            AppError::AccountDisabled => (
                actix_web::http::StatusCode::FORBIDDEN,
                "ACCOUNT_DISABLED",
                "Account has been disabled by an administrator".into(),
                None,
            ),
            AppError::Forbidden(msg) => (
                actix_web::http::StatusCode::FORBIDDEN,
                "FORBIDDEN",
                msg.clone(),
                None,
            ),
            AppError::MfaRequired => (
                actix_web::http::StatusCode::FORBIDDEN,
                "MFA_REQUIRED",
                "Multi-factor authentication is required".into(),
                None,
            ),
            AppError::MfaInvalid => (
                actix_web::http::StatusCode::UNAUTHORIZED,
                "MFA_INVALID",
                "The provided MFA code is invalid or expired".into(),
                None,
            ),
            AppError::TokenExpired => (
                actix_web::http::StatusCode::UNAUTHORIZED,
                "TOKEN_EXPIRED",
                "Token has expired".into(),
                None,
            ),
            AppError::TokenInvalid(msg) => (
                actix_web::http::StatusCode::UNAUTHORIZED,
                "TOKEN_INVALID",
                msg.clone(),
                None,
            ),
            AppError::RateLimitExceeded => (
                actix_web::http::StatusCode::TOO_MANY_REQUESTS,
                "RATE_LIMIT_EXCEEDED",
                "Too many requests".into(),
                None,
            ),
            AppError::Internal(msg) => {
                tracing::error!(error = %msg, "Internal server error");
                (
                    actix_web::http::StatusCode::INTERNAL_SERVER_ERROR,
                    "INTERNAL_ERROR",
                    "An unexpected error occurred".into(),
                    None,
                )
            }
            AppError::ServiceUnavailable => (
                actix_web::http::StatusCode::SERVICE_UNAVAILABLE,
                "SERVICE_UNAVAILABLE",
                "Service is temporarily unavailable".into(),
                None,
            ),
            AppError::Database(e) => {
                tracing::error!(error = %e, "Database error");
                (
                    actix_web::http::StatusCode::INTERNAL_SERVER_ERROR,
                    "INTERNAL_ERROR",
                    "An unexpected error occurred".into(),
                    None,
                )
            }
        };

        HttpResponse::build(status).json(ErrorResponse {
            code,
            message,
            details,
            trace_id: None,
        })
    }
}

/// Helper to convert validator errors into our `AppError::ValidationFields`.
impl From<validator::ValidationErrors> for AppError {
    fn from(errors: validator::ValidationErrors) -> Self {
        let fields: Vec<FieldError> = errors
            .field_errors()
            .into_iter()
            .flat_map(|(field, errs)| {
                errs.iter().map(move |e| FieldError {
                    field: field.to_string(),
                    message: e
                        .message
                        .as_ref()
                        .map(|m| m.to_string())
                        .unwrap_or_else(|| format!("Validation failed for {field}")),
                })
            })
            .collect();
        AppError::ValidationFields(fields)
    }
}
