pub mod handlers;

use actix_web::web;

/// Configure OAuth 2.0 / OIDC stub routes.
///
/// The OAuth endpoints are registered under `/api/v1/oauth/` and the well-known
/// discovery endpoints are registered at the root level.
pub fn configure_oauth(cfg: &mut web::ServiceConfig) {
    cfg.service(
        web::scope("/api/v1/oauth")
            .route("/authorize", web::get().to(handlers::authorize))
            .route("/token", web::post().to(handlers::token))
            .route("/revoke", web::post().to(handlers::revoke)),
    );
}

/// Configure well-known discovery endpoints (these should be public, no JWT required).
pub fn configure_well_known(cfg: &mut web::ServiceConfig) {
    cfg.route(
        "/.well-known/openid-configuration",
        web::get().to(handlers::openid_configuration),
    );
    cfg.route(
        "/.well-known/jwks.json",
        web::get().to(handlers::jwks),
    );
}
