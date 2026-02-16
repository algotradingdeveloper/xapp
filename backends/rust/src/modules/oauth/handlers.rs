use actix_web::HttpResponse;

/// GET /api/v1/oauth/authorize - OAuth 2.0 authorization endpoint (stub).
pub async fn authorize() -> HttpResponse {
    HttpResponse::NotImplemented().json(serde_json::json!({
        "error": "not_implemented"
    }))
}

/// POST /api/v1/oauth/token - OAuth 2.0 token endpoint (stub).
pub async fn token() -> HttpResponse {
    HttpResponse::NotImplemented().json(serde_json::json!({
        "error": "not_implemented"
    }))
}

/// POST /api/v1/oauth/revoke - OAuth 2.0 token revocation endpoint (stub).
pub async fn revoke() -> HttpResponse {
    HttpResponse::Ok().finish()
}

/// GET /.well-known/openid-configuration - OpenID Connect discovery document.
pub async fn openid_configuration() -> HttpResponse {
    HttpResponse::Ok().json(serde_json::json!({
        "issuer": "https://auth.example.com",
        "authorization_endpoint": "/api/v1/oauth/authorize",
        "token_endpoint": "/api/v1/oauth/token",
        "revocation_endpoint": "/api/v1/oauth/revoke",
        "jwks_uri": "/.well-known/jwks.json",
        "response_types_supported": ["code"],
        "subject_types_supported": ["public"],
        "id_token_signing_alg_values_supported": ["RS256"],
        "scopes_supported": ["openid", "profile", "email"],
        "token_endpoint_auth_methods_supported": ["client_secret_basic", "client_secret_post"],
        "grant_types_supported": ["authorization_code", "refresh_token"]
    }))
}

/// GET /.well-known/jwks.json - JSON Web Key Set (empty for now).
pub async fn jwks() -> HttpResponse {
    HttpResponse::Ok().json(serde_json::json!({
        "keys": []
    }))
}
