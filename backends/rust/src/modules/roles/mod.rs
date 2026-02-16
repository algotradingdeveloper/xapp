pub mod dto;
pub mod handlers;
pub mod models;
pub mod repository;
pub mod service;

use actix_web::web;

/// Configure role routes under `/api/organizations/{org_id}/roles`
/// and standalone `/api/v1/permissions`.
pub fn configure(cfg: &mut web::ServiceConfig) {
    cfg.service(
        web::scope("/api/organizations/{org_id}/roles")
            .route("", web::get().to(handlers::list))
            .route("", web::post().to(handlers::create))
            .route("/{role_id}", web::get().to(handlers::get_by_id))
            .route("/{role_id}", web::put().to(handlers::update))
            .route("/{role_id}", web::delete().to(handlers::delete))
            .route(
                "/{role_id}/permissions",
                web::get().to(handlers::list_permissions),
            )
            .route(
                "/{role_id}/permissions",
                web::post().to(handlers::assign_permission),
            )
            .route(
                "/{role_id}/permissions/{permission_id}",
                web::delete().to(handlers::remove_permission),
            ),
    );
    cfg.service(
        web::scope("/api/v1/permissions")
            .route("", web::get().to(handlers::list_all_permissions)),
    );
}
