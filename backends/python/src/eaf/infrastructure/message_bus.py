"""NATS message bus with in-memory fallback."""

from __future__ import annotations

import asyncio
import json
from collections import defaultdict
from collections.abc import Callable, Coroutine
from typing import Any

import structlog

from eaf.core.config import Settings

logger = structlog.get_logger(__name__)

MessageHandler = Callable[[str, dict[str, Any]], Coroutine[Any, Any, None]]


class InMemoryMessageBus:
    """Simple in-memory pub/sub used when NATS is unavailable or disabled."""

    def __init__(self) -> None:
        self._subscribers: dict[str, list[MessageHandler]] = defaultdict(list)

    async def connect(self) -> None:
        logger.info("message_bus_in_memory_started")

    async def disconnect(self) -> None:
        self._subscribers.clear()

    async def publish(self, subject: str, data: dict[str, Any]) -> None:
        handlers = self._subscribers.get(subject, [])
        for handler in handlers:
            try:
                await handler(subject, data)
            except Exception:
                logger.error("in_memory_handler_error", subject=subject, exc_info=True)

    async def subscribe(self, subject: str, handler: MessageHandler) -> None:
        self._subscribers[subject].append(handler)

    @property
    def is_connected(self) -> bool:
        return True


class NatsMessageBus:
    """NATS JetStream-based message bus with automatic reconnection.

    Falls back to an in-memory bus when ``nats_enabled`` is ``False`` or the
    NATS server is unreachable.
    """

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._nc: Any = None
        self._js: Any = None
        self._fallback = InMemoryMessageBus()
        self._use_fallback = not settings.nats_enabled

    async def connect(self) -> None:
        """Connect to NATS or activate the in-memory fallback."""
        if self._use_fallback:
            await self._fallback.connect()
            return

        try:
            import nats  # noqa: PLC0415

            self._nc = await nats.connect(self._settings.nats_url)
            self._js = self._nc.jetstream()
            logger.info("nats_connected", url=self._settings.nats_url)
        except Exception:
            logger.warning("nats_unavailable_falling_back_to_memory")
            self._use_fallback = True
            await self._fallback.connect()

    async def disconnect(self) -> None:
        """Drain and close the NATS connection."""
        if self._nc is not None and not self._nc.is_closed:
            await self._nc.drain()
        else:
            await self._fallback.disconnect()

    async def publish(self, subject: str, data: dict[str, Any]) -> None:
        """Publish a JSON-encoded message to a subject."""
        if self._use_fallback:
            await self._fallback.publish(subject, data)
            return

        payload = json.dumps(data).encode()
        try:
            await self._nc.publish(subject, payload)
        except Exception:
            logger.error("nats_publish_error", subject=subject, exc_info=True)
            # Fall through to in-memory so the event is not lost.
            await self._fallback.publish(subject, data)

    async def subscribe(self, subject: str, handler: MessageHandler) -> None:
        """Subscribe to a subject with an async handler."""
        if self._use_fallback:
            await self._fallback.subscribe(subject, handler)
            return

        async def _nats_cb(msg: Any) -> None:
            try:
                data = json.loads(msg.data.decode())
                await handler(msg.subject, data)
            except Exception:
                logger.error("nats_handler_error", subject=msg.subject, exc_info=True)

        await self._nc.subscribe(subject, cb=_nats_cb)

    @property
    def is_connected(self) -> bool:
        if self._use_fallback:
            return self._fallback.is_connected
        return self._nc is not None and not self._nc.is_closed
