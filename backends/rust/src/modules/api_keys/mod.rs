pub mod dto;
pub mod handlers;
pub mod models;
pub mod repository;
pub mod service;

use actix_web::web;

/// Configure API key routes under `/api/organizations/{org_id}/api-keys`
/// and standalone `/api/v1/api-keys`.
pub fn configure(cfg: &mut web::ServiceConfig) {
    cfg.service(
        web::scope("/api/organizations/{org_id}/api-keys")
            .route("", web::get().to(handlers::list))
            .route("", web::post().to(handlers::create))
            .route("/{key_id}", web::get().to(handlers::get_by_id))
            .route("/{key_id}", web::delete().to(handlers::delete))
            .route("/{key_id}/revoke", web::post().to(handlers::revoke))
            .route(
                "/{key_id}/regenerate",
                web::post().to(handlers::regenerate),
            ),
    );
    cfg.service(
        web::scope("/api/v1/api-keys")
            .route(
                "/{key_id}/regenerate",
                web::post().to(handlers::regenerate_standalone),
            ),
    );
}
