use sqlx::PgPool;

/// Shared test utilities for integration tests.

/// Create a database pool pointed at the test database.
///
/// Expects the `DATABASE_URL` environment variable to be set (typically
/// via `.env.test` or CI configuration).
pub async fn setup_test_pool() -> PgPool {
    dotenvy::dotenv().ok();

    let database_url =
        std::env::var("DATABASE_URL").expect("DATABASE_URL must be set for integration tests");

    let pool = sqlx::postgres::PgPoolOptions::new()
        .max_connections(5)
        .connect(&database_url)
        .await
        .expect("Failed to connect to test database");

    // Run migrations against the test database
    sqlx::migrate!("./migrations")
        .run(&pool)
        .await
        .expect("Failed to run migrations");

    pool
}

/// Generate a random email address for test isolation.
pub fn random_email() -> String {
    format!("test-{}@example.com", uuid::Uuid::new_v4())
}

/// Generate a random username for test isolation.
pub fn random_username() -> String {
    format!("user_{}", &uuid::Uuid::new_v4().to_string()[..8])
}

/// Generate a random slug for test isolation.
pub fn random_slug() -> String {
    format!("org-{}", &uuid::Uuid::new_v4().to_string()[..8])
}
