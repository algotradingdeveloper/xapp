pub mod dto;
pub mod handlers;
pub mod models;
pub mod repository;
pub mod service;

use actix_web::web;

/// Configure organization routes under `/api/organizations` and `/api/v1/organizations`.
pub fn configure(cfg: &mut web::ServiceConfig) {
    cfg.service(
        web::scope("/api/organizations")
            .route("", web::get().to(handlers::list))
            .route("", web::post().to(handlers::create))
            .route("/{id}", web::get().to(handlers::get_by_id))
            .route("/{id}", web::put().to(handlers::update))
            .route("/{id}", web::delete().to(handlers::delete)),
    );
    cfg.service(
        web::scope("/api/v1/organizations")
            .route("/{id}", web::patch().to(handlers::patch))
            .route("/by-slug/{slug}", web::get().to(handlers::get_by_slug)),
    );
}
