use config::{Config, Environment, File};
use serde::Deserialize;

/// Top-level application configuration deserialized from environment variables
/// and optional configuration files. Environment variables use the `EAF__` prefix
/// with double-underscore nesting (e.g. `EAF__SERVER__PORT`).
#[derive(Debug, Deserialize, Clone)]
pub struct AppConfig {
    pub server: ServerConfig,
    pub database: DatabaseConfig,
    pub jwt: JwtConfig,
    pub redis: RedisConfig,
    pub nats: NatsConfig,
    pub cors: CorsConfig,
}

#[derive(Debug, Deserialize, Clone)]
pub struct ServerConfig {
    #[serde(default = "default_host")]
    pub host: String,
    #[serde(default = "default_port")]
    pub port: u16,
    #[serde(default = "default_workers")]
    pub workers: usize,
}

#[derive(Debug, Deserialize, Clone)]
pub struct DatabaseConfig {
    pub url: String,
    #[serde(default = "default_max_connections")]
    pub max_connections: u32,
    #[serde(default = "default_min_connections")]
    pub min_connections: u32,
}

#[derive(Debug, Deserialize, Clone)]
pub struct JwtConfig {
    pub secret: String,
    #[serde(default = "default_issuer")]
    pub issuer: String,
    #[serde(default = "default_audience")]
    pub audience: String,
    #[serde(default = "default_access_token_expiry")]
    pub access_token_expiry_secs: i64,
    #[serde(default = "default_refresh_token_expiry")]
    pub refresh_token_expiry_secs: i64,
}

#[derive(Debug, Deserialize, Clone)]
pub struct RedisConfig {
    #[serde(default = "default_redis_url")]
    pub url: String,
}

#[derive(Debug, Deserialize, Clone)]
pub struct NatsConfig {
    #[serde(default = "default_nats_url")]
    pub url: String,
}

#[derive(Debug, Deserialize, Clone)]
pub struct CorsConfig {
    #[serde(default = "default_cors_origins")]
    pub origins: String,
}

// ---------------------------------------------------------------------------
// Defaults
// ---------------------------------------------------------------------------

fn default_host() -> String {
    "127.0.0.1".into()
}
fn default_port() -> u16 {
    8080
}
fn default_workers() -> usize {
    4
}
fn default_max_connections() -> u32 {
    20
}
fn default_min_connections() -> u32 {
    5
}
fn default_issuer() -> String {
    "eaf-api".into()
}
fn default_audience() -> String {
    "eaf-client".into()
}
fn default_access_token_expiry() -> i64 {
    900
}
fn default_refresh_token_expiry() -> i64 {
    604800
}
fn default_redis_url() -> String {
    "redis://localhost:6379".into()
}
fn default_nats_url() -> String {
    "nats://localhost:4222".into()
}
fn default_cors_origins() -> String {
    "http://localhost:3000".into()
}

impl AppConfig {
    /// Load configuration from optional file `config/default.toml` and environment
    /// variables prefixed with `EAF__` (double-underscore separator).
    pub fn load() -> Result<Self, config::ConfigError> {
        let cfg = Config::builder()
            .add_source(File::with_name("config/default").required(false))
            .add_source(
                Environment::with_prefix("EAF")
                    .prefix_separator("__")
                    .separator("__"),
            )
            .build()?;

        cfg.try_deserialize()
    }
}
