use actix_cors::Cors;
use actix_web::{middleware, web, App, HttpResponse, HttpServer};
use std::sync::Arc;
use tracing::info;
use tracing_actix_web::TracingLogger;

mod core;
mod infrastructure;
mod modules;
mod shared;

use crate::core::auth::JwtMiddleware;
use crate::core::config::AppConfig;

#[actix_web::main]
async fn main() -> std::io::Result<()> {
    // Load .env file if present (development convenience)
    dotenvy::dotenv().ok();

    // Initialise structured logging
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| tracing_subscriber::EnvFilter::new("eaf_api=info,actix_web=info")),
        )
        .with_target(true)
        .json()
        .init();

    // Load configuration
    let config = AppConfig::load().expect("Failed to load configuration");
    let bind_addr = format!("{}:{}", config.server.host, config.server.port);
    let workers = config.server.workers;

    info!(
        host = %config.server.host,
        port = config.server.port,
        "Starting EAF API (Rust/Actix-web)"
    );

    // Database pool
    let db_pool = core::database::init_pool(&config.database)
        .await
        .expect("Failed to initialise database pool");

    // Redis cache (optional -- log warning on failure but don't crash)
    let _cache = match infrastructure::cache::RedisCache::new(&config.redis).await {
        Ok(c) => Some(c),
        Err(e) => {
            tracing::warn!(error = %e, "Redis unavailable -- caching disabled");
            None
        }
    };

    // NATS message bus (optional)
    let _bus = match infrastructure::message_bus::MessageBus::new(&config.nats).await {
        Ok(b) => Some(b),
        Err(e) => {
            tracing::warn!(error = %e, "NATS unavailable -- event bus disabled");
            None
        }
    };

    // Shared JWT config for middleware and handlers
    let jwt_config = Arc::new(config.jwt.clone());
    let jwt_config_data = web::Data::new(config.jwt.clone());

    // Parse CORS origins
    let cors_origins: Vec<String> = config
        .cors
        .origins
        .split(',')
        .map(|s| s.trim().to_string())
        .collect();

    // Start HTTP server
    HttpServer::new(move || {
        // Build CORS policy
        let mut cors = Cors::default()
            .allow_any_header()
            .allow_any_method()
            .supports_credentials();
        for origin in &cors_origins {
            cors = cors.allowed_origin(origin);
        }

        App::new()
            // Global middleware
            .wrap(TracingLogger::default())
            .wrap(cors)
            .wrap(middleware::Compress::default())
            // Shared application state
            .app_data(web::Data::new(db_pool.clone()))
            .app_data(jwt_config_data.clone())
            // JSON payload configuration
            .app_data(web::JsonConfig::default().limit(1_048_576)) // 1 MiB
            // --------------- Public routes (no JWT required) ---------------
            .route("/health", web::get().to(health))
            .route("/ready", web::get().to(ready))
            // Auth endpoints (register, login, refresh, forgot/reset are public)
            .configure(modules::identity::configure)
            // Well-known discovery endpoints (public)
            .configure(modules::oauth::configure_well_known)
            // OAuth endpoints (public -- stubs for now)
            .configure(modules::oauth::configure_oauth)
            // --------------- Protected routes (JWT required) ---------------
            .service(
                web::scope("")
                    .wrap(JwtMiddleware {
                        jwt_config: jwt_config.clone(),
                    })
                    .configure(modules::organizations::configure)
                    .configure(modules::users::configure)
                    .configure(modules::teams::configure)
                    .configure(modules::devices::configure)
                    .configure(modules::roles::configure)
                    .configure(modules::api_keys::configure),
            )
    })
    .workers(workers)
    .bind(&bind_addr)?
    .run()
    .await
}

// ---------------------------------------------------------------------------
// Health / readiness probes
// ---------------------------------------------------------------------------

async fn health() -> HttpResponse {
    HttpResponse::Ok().json(serde_json::json!({ "status": "healthy" }))
}

async fn ready(pool: web::Data<sqlx::PgPool>) -> HttpResponse {
    // Quick connectivity check
    match sqlx::query("SELECT 1").execute(pool.get_ref()).await {
        Ok(_) => HttpResponse::Ok().json(serde_json::json!({ "status": "ready" })),
        Err(_) => HttpResponse::ServiceUnavailable()
            .json(serde_json::json!({ "status": "not ready" })),
    }
}
