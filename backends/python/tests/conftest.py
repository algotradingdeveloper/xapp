"""Pytest fixtures for EAF API tests.

Provides an async test client backed by an in-memory SQLite database,
pre-built authentication headers, and reusable factory helpers.
"""

from __future__ import annotations

import asyncio
from collections.abc import AsyncGenerator
from datetime import datetime
from typing import Any
from uuid import UUID, uuid4

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from eaf.core.config import Settings
from eaf.core.database import Base, Database
from eaf.core.security import create_access_token
from eaf.main import create_app

# ── Async event loop ─────────────────────────────────────────────────────


@pytest.fixture(scope="session")
def event_loop():
    """Create a single event loop for the entire test session."""
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


# ── Settings overrides ───────────────────────────────────────────────────


@pytest.fixture(scope="session")
def test_settings() -> Settings:
    """Return settings configured for testing (in-memory SQLite)."""
    return Settings(
        database_url="sqlite+aiosqlite:///:memory:",
        database_echo=False,
        redis_url="redis://localhost:6379/15",
        nats_enabled=False,
        jwt_secret="test-secret-key-minimum-32-characters-long!!",
        debug=True,
        environment="test",
    )


# ── Database ─────────────────────────────────────────────────────────────


@pytest_asyncio.fixture(scope="session")
async def db_engine(test_settings: Settings):
    """Create an async engine and build all tables once per session."""
    engine = create_async_engine(test_settings.database_url, echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield engine
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()


@pytest_asyncio.fixture
async def db_session(db_engine) -> AsyncGenerator[AsyncSession, None]:
    """Provide a transactional database session that rolls back after each test."""
    session_factory = async_sessionmaker(bind=db_engine, class_=AsyncSession, expire_on_commit=False)
    async with session_factory() as session:
        async with session.begin():
            yield session
            await session.rollback()


# ── Application & HTTP client ────────────────────────────────────────────


@pytest_asyncio.fixture
async def app(db_engine, test_settings: Settings):
    """Create a FastAPI app wired to the test database."""
    application = create_app()

    # Replace the database with a test-scoped one
    test_db = Database.__new__(Database)
    test_db._engine = db_engine
    test_db._session_factory = async_sessionmaker(bind=db_engine, class_=AsyncSession, expire_on_commit=False)
    application.state.database = test_db

    return application


@pytest_asyncio.fixture
async def client(app) -> AsyncGenerator[AsyncClient, None]:
    """Provide an async HTTP client for the test app."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
        yield ac


# ── Auth helpers ──────────────────────────────────────────────────────────


@pytest.fixture
def test_user_id() -> UUID:
    """A stable user ID used across tests."""
    return uuid4()


@pytest.fixture
def test_org_id() -> UUID:
    """A stable organization ID used across tests."""
    return uuid4()


@pytest.fixture
def auth_headers(test_user_id: UUID, test_org_id: UUID, test_settings: Settings) -> dict[str, str]:
    """Return Authorization headers with a valid access token for the test user."""
    token = create_access_token(
        user_id=test_user_id,
        organization_id=test_org_id,
        settings=test_settings,
        is_super_admin=False,
    )
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def super_admin_headers(test_user_id: UUID, test_org_id: UUID, test_settings: Settings) -> dict[str, str]:
    """Return Authorization headers for a super-admin user."""
    token = create_access_token(
        user_id=test_user_id,
        organization_id=test_org_id,
        settings=test_settings,
        is_super_admin=True,
    )
    return {"Authorization": f"Bearer {token}"}
