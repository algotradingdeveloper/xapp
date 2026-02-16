"""Application configuration using Pydantic Settings."""

from __future__ import annotations

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Central configuration for the EAF API.

    Values are loaded from environment variables (prefixed with ``EAF_``) and
    can be overridden by a ``.env`` file located in the project root.
    """

    model_config = SettingsConfigDict(
        env_prefix="EAF_",
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # ── Application ────────────────────────────────────────────────────
    app_name: str = "EAF API"
    app_version: str = "0.1.0"
    debug: bool = False
    environment: str = "development"
    log_level: str = "INFO"

    # ── Server ─────────────────────────────────────────────────────────
    host: str = "0.0.0.0"
    port: int = 8000
    cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:3000"])

    # ── Database ───────────────────────────────────────────────────────
    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/eaf"
    database_echo: bool = False
    database_pool_size: int = 20
    database_max_overflow: int = 10

    # ── Redis ──────────────────────────────────────────────────────────
    redis_url: str = "redis://localhost:6379/0"
    redis_prefix: str = "eaf:"

    # ── NATS ───────────────────────────────────────────────────────────
    nats_url: str = "nats://localhost:4222"
    nats_enabled: bool = False

    # ── JWT ─────────────────────────────────────────────────────────────
    jwt_secret: str = "CHANGE-ME-IN-PRODUCTION-minimum-32-characters-long"
    jwt_algorithm: str = "HS256"
    jwt_issuer: str = "eaf-api"
    jwt_audience: str = "eaf-client"
    jwt_access_token_expire_minutes: int = 30
    jwt_refresh_token_expire_days: int = 7

    # ── MFA ─────────────────────────────────────────────────────────────
    mfa_issuer: str = "EAF"
    mfa_recovery_codes_count: int = 8

    # ── API Keys ───────────────────────────────────────────────────────
    api_key_prefix: str = "eaf_"
    api_key_length: int = 48

    # ── Multitenancy ───────────────────────────────────────────────────
    tenant_header: str = "X-Tenant-Id"

    @property
    def sync_database_url(self) -> str:
        """Return a synchronous database URL for Alembic migrations."""
        return self.database_url.replace("+asyncpg", "")


def get_settings() -> Settings:
    """Factory function returning a cached Settings instance."""
    return Settings()
