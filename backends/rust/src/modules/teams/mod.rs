pub mod dto;
pub mod handlers;
pub mod models;
pub mod repository;
pub mod service;

use actix_web::web;

/// Configure team routes under `/api/organizations/{org_id}/teams`.
pub fn configure(cfg: &mut web::ServiceConfig) {
    cfg.service(
        web::scope("/api/organizations/{org_id}/teams")
            .route("", web::get().to(handlers::list))
            .route("", web::post().to(handlers::create))
            .route("/{team_id}", web::get().to(handlers::get_by_id))
            .route("/{team_id}", web::put().to(handlers::update))
            .route("/{team_id}", web::delete().to(handlers::delete))
            .route("/{team_id}/members", web::get().to(handlers::list_members))
            .route("/{team_id}/members", web::post().to(handlers::add_member))
            .route(
                "/{team_id}/members/{user_id}",
                web::delete().to(handlers::remove_member),
            ),
    );
}
