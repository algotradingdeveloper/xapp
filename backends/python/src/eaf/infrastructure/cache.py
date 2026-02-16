"""Redis cache provider with get/set/delete operations."""

from __future__ import annotations

import json
from typing import Any

import structlog
from redis.asyncio import Redis

from eaf.core.config import Settings

logger = structlog.get_logger(__name__)


class CacheProvider:
    """Async Redis cache with key-prefix namespacing and JSON serialization.

    Falls back to a no-op in-memory dict when Redis is unavailable, ensuring
    the application can start without a Redis instance.
    """

    def __init__(self, settings: Settings) -> None:
        self._prefix = settings.redis_prefix
        self._redis: Redis | None = None
        self._fallback: dict[str, str] = {}
        self._settings = settings

    async def connect(self) -> None:
        """Attempt to connect to Redis; fall back to in-memory store on failure."""
        try:
            self._redis = Redis.from_url(
                self._settings.redis_url,
                decode_responses=True,
            )
            await self._redis.ping()
            logger.info("redis_connected", url=self._settings.redis_url)
        except Exception:
            logger.warning("redis_unavailable_falling_back_to_memory")
            self._redis = None

    async def disconnect(self) -> None:
        """Close the Redis connection if one is active."""
        if self._redis is not None:
            await self._redis.aclose()
            self._redis = None

    def _key(self, key: str) -> str:
        return f"{self._prefix}{key}"

    async def get(self, key: str) -> Any | None:
        """Get a value by key, deserializing from JSON."""
        prefixed = self._key(key)
        try:
            if self._redis is not None:
                raw = await self._redis.get(prefixed)
            else:
                raw = self._fallback.get(prefixed)
            if raw is None:
                return None
            return json.loads(raw)
        except Exception:
            logger.warning("cache_get_error", key=key, exc_info=True)
            return None

    async def set(self, key: str, value: Any, ttl_seconds: int | None = None) -> None:
        """Set a value by key, serializing to JSON with an optional TTL."""
        prefixed = self._key(key)
        raw = json.dumps(value)
        try:
            if self._redis is not None:
                if ttl_seconds:
                    await self._redis.setex(prefixed, ttl_seconds, raw)
                else:
                    await self._redis.set(prefixed, raw)
            else:
                self._fallback[prefixed] = raw
        except Exception:
            logger.warning("cache_set_error", key=key, exc_info=True)

    async def delete(self, key: str) -> None:
        """Delete a value by key."""
        prefixed = self._key(key)
        try:
            if self._redis is not None:
                await self._redis.delete(prefixed)
            else:
                self._fallback.pop(prefixed, None)
        except Exception:
            logger.warning("cache_delete_error", key=key, exc_info=True)

    async def exists(self, key: str) -> bool:
        """Check whether a key exists in the cache."""
        prefixed = self._key(key)
        try:
            if self._redis is not None:
                return bool(await self._redis.exists(prefixed))
            return prefixed in self._fallback
        except Exception:
            return False

    async def flush_pattern(self, pattern: str) -> None:
        """Delete all keys matching a glob pattern (Redis only)."""
        full_pattern = self._key(pattern)
        try:
            if self._redis is not None:
                cursor: int = 0
                while True:
                    cursor, keys = await self._redis.scan(cursor, match=full_pattern, count=100)
                    if keys:
                        await self._redis.delete(*keys)
                    if cursor == 0:
                        break
            else:
                to_delete = [k for k in self._fallback if k.startswith(full_pattern.replace("*", ""))]
                for k in to_delete:
                    del self._fallback[k]
        except Exception:
            logger.warning("cache_flush_error", pattern=pattern, exc_info=True)
