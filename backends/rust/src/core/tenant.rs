use actix_web::{dev::Payload, Error, FromRequest, HttpMessage, HttpRequest};
use std::future::{ready, Ready};
use uuid::Uuid;

use super::auth::Claims;
use super::errors::AppError;

/// Resolved tenant information extracted from:
/// 1. JWT `org_id` claim (highest priority)
/// 2. `X-Tenant-Id` header
/// 3. Subdomain from the `Host` header
///
/// Use this as an Actix-web handler parameter to obtain the resolved tenant.
#[derive(Debug, Clone)]
pub struct ResolvedTenant {
    pub tenant_id: Uuid,
    pub source: TenantSource,
}

/// Describes how the tenant was resolved.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum TenantSource {
    /// Resolved from the JWT `org_id` claim.
    Jwt,
    /// Resolved from the `X-Tenant-Id` request header.
    Header,
    /// Resolved from the subdomain of the `Host` header.
    Subdomain,
}

impl FromRequest for ResolvedTenant {
    type Error = Error;
    type Future = Ready<Result<Self, Self::Error>>;

    fn from_request(req: &HttpRequest, _payload: &mut Payload) -> Self::Future {
        let result = resolve_tenant(req);
        ready(result.map_err(Into::into))
    }
}

/// Core resolution logic. Attempts each strategy in priority order.
fn resolve_tenant(req: &HttpRequest) -> Result<ResolvedTenant, AppError> {
    // 1. JWT org_id claim (inserted by JwtMiddleware)
    if let Some(claims) = req.extensions().get::<Claims>() {
        return Ok(ResolvedTenant {
            tenant_id: claims.org_id,
            source: TenantSource::Jwt,
        });
    }

    // 2. X-Tenant-Id header
    if let Some(header_value) = req.headers().get("X-Tenant-Id") {
        if let Ok(header_str) = header_value.to_str() {
            if let Ok(id) = Uuid::parse_str(header_str) {
                return Ok(ResolvedTenant {
                    tenant_id: id,
                    source: TenantSource::Header,
                });
            }
        }
    }

    // 3. Subdomain from Host header
    if let Some(host_value) = req.headers().get("Host") {
        if let Ok(host_str) = host_value.to_str() {
            if let Some(tenant_id) = extract_tenant_from_subdomain(host_str) {
                return Ok(ResolvedTenant {
                    tenant_id,
                    source: TenantSource::Subdomain,
                });
            }
        }
    }

    Err(AppError::Unauthorized(
        "Unable to resolve tenant: provide a valid JWT, X-Tenant-Id header, or use a tenant subdomain".into(),
    ))
}

/// Attempt to parse a UUID from the first subdomain segment of a host string.
/// For example, `abc123.example.com` would try to parse `abc123` as a UUID.
fn extract_tenant_from_subdomain(host: &str) -> Option<Uuid> {
    // Strip optional port
    let hostname = host.split(':').next()?;

    // Split by dots
    let parts: Vec<&str> = hostname.split('.').collect();

    // Need at least 3 parts for a subdomain (sub.domain.tld)
    if parts.len() >= 3 {
        Uuid::parse_str(parts[0]).ok()
    } else {
        None
    }
}
