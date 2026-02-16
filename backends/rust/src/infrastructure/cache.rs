use redis::aio::ConnectionManager;
use redis::Client;
use tracing::info;

use crate::core::config::RedisConfig;
use crate::core::errors::AppError;

/// Thin wrapper around a Redis [`ConnectionManager`] that provides
/// connection setup and convenience helpers for cache operations.
#[derive(Clone)]
pub struct RedisCache {
    conn: ConnectionManager,
}

impl RedisCache {
    /// Connect to Redis using the provided configuration.
    pub async fn new(cfg: &RedisConfig) -> Result<Self, AppError> {
        info!(url = %cfg.url, "Connecting to Redis");
        let client = Client::open(cfg.url.as_str())
            .map_err(|e| AppError::Internal(format!("Redis client error: {e}")))?;
        let conn = ConnectionManager::new(client)
            .await
            .map_err(|e| AppError::Internal(format!("Redis connection error: {e}")))?;
        info!("Redis connection established");
        Ok(Self { conn })
    }

    /// Get the underlying connection manager for direct command execution.
    pub fn connection(&self) -> ConnectionManager {
        self.conn.clone()
    }

    /// Store a value with an expiration (seconds).
    pub async fn set_ex(&self, key: &str, value: &str, ttl_secs: u64) -> Result<(), AppError> {
        let mut conn = self.conn.clone();
        redis::cmd("SETEX")
            .arg(key)
            .arg(ttl_secs)
            .arg(value)
            .query_async::<()>(&mut conn)
            .await
            .map_err(|e| AppError::Internal(format!("Redis SETEX error: {e}")))?;
        Ok(())
    }

    /// Retrieve a value by key.
    pub async fn get(&self, key: &str) -> Result<Option<String>, AppError> {
        let mut conn = self.conn.clone();
        let result: Option<String> = redis::cmd("GET")
            .arg(key)
            .query_async(&mut conn)
            .await
            .map_err(|e| AppError::Internal(format!("Redis GET error: {e}")))?;
        Ok(result)
    }

    /// Delete a key.
    pub async fn del(&self, key: &str) -> Result<(), AppError> {
        let mut conn = self.conn.clone();
        redis::cmd("DEL")
            .arg(key)
            .query_async::<()>(&mut conn)
            .await
            .map_err(|e| AppError::Internal(format!("Redis DEL error: {e}")))?;
        Ok(())
    }
}
