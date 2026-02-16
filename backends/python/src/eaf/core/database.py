"""SQLAlchemy async engine and session factory."""

from __future__ import annotations

from collections.abc import AsyncGenerator

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from eaf.core.config import Settings


class Base(DeclarativeBase):
    """Declarative base class for all ORM models."""


class Database:
    """Manages the async SQLAlchemy engine and session factory.

    Typical usage::

        db = Database(settings)
        await db.connect()
        async with db.session() as session:
            ...
        await db.disconnect()
    """

    def __init__(self, settings: Settings) -> None:
        self._engine = create_async_engine(
            settings.database_url,
            echo=settings.database_echo,
            pool_size=settings.database_pool_size,
            max_overflow=settings.database_max_overflow,
            pool_pre_ping=True,
        )
        self._session_factory = async_sessionmaker(
            bind=self._engine,
            class_=AsyncSession,
            expire_on_commit=False,
        )

    async def connect(self) -> None:
        """Verify connectivity by touching the engine."""
        async with self._engine.begin() as conn:
            await conn.run_sync(lambda _: None)

    async def disconnect(self) -> None:
        """Dispose of the engine and release all pooled connections."""
        await self._engine.dispose()

    def session(self) -> AsyncSession:
        """Return a new async session (use as a context manager)."""
        return self._session_factory()

    async def get_session(self) -> AsyncGenerator[AsyncSession, None]:
        """Dependency-injection helper that yields a session and closes it."""
        async with self._session_factory() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise
            finally:
                await session.close()
