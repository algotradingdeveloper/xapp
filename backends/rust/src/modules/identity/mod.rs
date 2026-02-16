pub mod dto;
pub mod handlers;
pub mod models;
pub mod repository;
pub mod service;

use actix_web::web;

/// Configure identity (auth) routes under `/api/auth`.
pub fn configure(cfg: &mut web::ServiceConfig) {
    cfg.service(
        web::scope("/api/auth")
            .route("/register", web::post().to(handlers::register))
            .route("/login", web::post().to(handlers::login))
            .route("/refresh", web::post().to(handlers::refresh_token))
            .route("/logout", web::post().to(handlers::logout))
            .route("/forgot-password", web::post().to(handlers::forgot_password))
            .route("/reset-password", web::post().to(handlers::reset_password))
            .route("/change-password", web::post().to(handlers::change_password))
            .route("/me", web::get().to(handlers::me))
            .route("/mfa/setup", web::post().to(handlers::mfa_setup))
            .route("/mfa/verify", web::post().to(handlers::mfa_verify)),
    );
}
