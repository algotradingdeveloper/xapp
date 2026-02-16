pub mod dto;
pub mod handlers;
pub mod models;
pub mod repository;
pub mod service;

use actix_web::web;

/// Configure device routes under `/api/organizations/{org_id}/devices`.
pub fn configure(cfg: &mut web::ServiceConfig) {
    cfg.service(
        web::scope("/api/organizations/{org_id}/devices")
            .route("", web::get().to(handlers::list))
            .route("", web::post().to(handlers::create))
            .route("/{device_id}", web::get().to(handlers::get_by_id))
            .route("/{device_id}", web::put().to(handlers::update))
            .route("/{device_id}", web::delete().to(handlers::delete))
            .route("/{device_id}/trust", web::post().to(handlers::trust))
            .route("/{device_id}/untrust", web::post().to(handlers::untrust)),
    );
}
