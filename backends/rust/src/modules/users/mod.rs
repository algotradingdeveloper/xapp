pub mod dto;
pub mod handlers;
pub mod models;
pub mod repository;
pub mod service;

use actix_web::web;

/// Configure user management routes under `/api/organizations/{org_id}/users`.
pub fn configure(cfg: &mut web::ServiceConfig) {
    cfg.service(
        web::scope("/api/organizations/{org_id}/users")
            .route("", web::get().to(handlers::list))
            .route("", web::post().to(handlers::create))
            .route("/{user_id}", web::get().to(handlers::get_by_id))
            .route("/{user_id}", web::put().to(handlers::update))
            .route("/{user_id}", web::delete().to(handlers::delete))
            .route("/{user_id}/roles", web::post().to(handlers::assign_role))
            .route(
                "/{user_id}/roles/{role_id}",
                web::delete().to(handlers::remove_role),
            ),
    );
}
