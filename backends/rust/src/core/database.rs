use sqlx::postgres::{PgPool, PgPoolOptions};
use tracing::info;

use super::config::DatabaseConfig;

/// Initialise a PostgreSQL connection pool from the provided configuration.
///
/// The pool is configured with connection limits and will run any pending
/// sqlx migrations found in the `migrations/` directory.
pub async fn init_pool(cfg: &DatabaseConfig) -> Result<PgPool, sqlx::Error> {
    info!(
        max_connections = cfg.max_connections,
        min_connections = cfg.min_connections,
        "Connecting to PostgreSQL"
    );

    let pool = PgPoolOptions::new()
        .max_connections(cfg.max_connections)
        .min_connections(cfg.min_connections)
        .connect(&cfg.url)
        .await?;

    // Run pending migrations
    sqlx::migrate!("./migrations").run(&pool).await?;

    info!("Database connection pool established and migrations applied");
    Ok(pool)
}
