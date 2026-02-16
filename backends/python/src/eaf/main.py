"""FastAPI application factory with lifespan management, CORS, routers, and error handlers."""

from __future__ import annotations

from contextlib import asynccontextmanager
from collections.abc import AsyncGenerator
from typing import Any
from uuid import uuid4

import structlog
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from eaf.core.config import Settings, get_settings
from eaf.core.database import Database
from eaf.core.exceptions import (
    AccountDisabledError,
    AccountLockedError,
    ConflictError,
    EafException,
    ForbiddenError,
    InvalidCredentialsError,
    MfaRequiredError,
    NotFoundError,
    TokenExpiredError,
    TokenInvalidError,
    UnauthorizedError,
    ValidationError,
)
from eaf.infrastructure.cache import CacheProvider
from eaf.infrastructure.message_bus import NatsMessageBus
from eaf.modules.identity.router import router as identity_router
from eaf.modules.organizations.router import router as organizations_router
from eaf.modules.users.router import router as users_router
from eaf.modules.teams.router import router as teams_router
from eaf.modules.devices.router import router as devices_router
from eaf.modules.roles.router import router as roles_router
from eaf.modules.roles.router import permissions_router
from eaf.modules.api_keys.router import router as api_keys_router
from eaf.modules.oauth.router import router as oauth_router

logger = structlog.get_logger(__name__)

# ── HTTP status mapping for custom exceptions ────────────────────────────

_EXCEPTION_STATUS_MAP: dict[type[EafException], int] = {
    NotFoundError: 404,
    ConflictError: 409,
    UnauthorizedError: 401,
    ForbiddenError: 403,
    ValidationError: 422,
    InvalidCredentialsError: 401,
    AccountLockedError: 423,
    AccountDisabledError: 403,
    MfaRequiredError: 403,
    TokenExpiredError: 401,
    TokenInvalidError: 401,
}


# ── Lifespan ─────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Startup/shutdown lifecycle for the FastAPI application."""
    settings = get_settings()

    # Configure structlog
    structlog.configure(
        processors=[
            structlog.contextvars.merge_contextvars,
            structlog.processors.add_log_level,
            structlog.processors.StackInfoRenderer(),
            structlog.dev.set_exc_info,
            structlog.processors.TimeStamper(fmt="iso"),
            structlog.dev.ConsoleRenderer() if settings.debug else structlog.processors.JSONRenderer(),
        ],
        wrapper_class=structlog.make_filtering_bound_logger(structlog.get_level_from_name(settings.log_level)),
        context_class=dict,
        logger_factory=structlog.PrintLoggerFactory(),
        cache_logger_on_first_use=True,
    )

    # Database
    database = Database(settings)
    await database.connect()
    app.state.database = database
    logger.info("database_connected")

    # Cache
    cache = CacheProvider(settings)
    await cache.connect()
    app.state.cache = cache

    # Message bus
    message_bus = NatsMessageBus(settings)
    await message_bus.connect()
    app.state.message_bus = message_bus

    logger.info("eaf_api_started", version=settings.app_version, environment=settings.environment)

    yield

    # Shutdown
    await message_bus.disconnect()
    await cache.disconnect()
    await database.disconnect()
    logger.info("eaf_api_stopped")


# ── App factory ──────────────────────────────────────────────────────────

def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    settings = get_settings()

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        docs_url="/docs" if settings.debug else None,
        redoc_url="/redoc" if settings.debug else None,
        lifespan=lifespan,
    )

    # ── CORS ──────────────────────────────────────────────────────────
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # ── Exception handlers ────────────────────────────────────────────

    @app.exception_handler(EafException)
    async def eaf_exception_handler(request: Request, exc: EafException) -> JSONResponse:
        trace_id = request.headers.get("X-Correlation-Id", str(uuid4()))
        status_code = _EXCEPTION_STATUS_MAP.get(type(exc), 500)
        body: dict[str, Any] = {
            "code": exc.code,
            "message": exc.message,
            "trace_id": trace_id,
        }
        if isinstance(exc, ValidationError) and exc.details:
            body["details"] = exc.details
        if isinstance(exc, MfaRequiredError):
            body["mfa_token"] = exc.mfa_token
        return JSONResponse(status_code=status_code, content=body)

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
        trace_id = request.headers.get("X-Correlation-Id", str(uuid4()))
        details = []
        for error in exc.errors():
            field = ".".join(str(loc) for loc in error["loc"] if loc != "body")
            details.append({"field": field, "message": error["msg"]})
        return JSONResponse(
            status_code=422,
            content={
                "code": "VALIDATION_FAILED",
                "message": "One or more fields failed validation",
                "details": details,
                "trace_id": trace_id,
            },
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
        trace_id = request.headers.get("X-Correlation-Id", str(uuid4()))
        logger.error("unhandled_exception", exc_info=exc, trace_id=trace_id)
        return JSONResponse(
            status_code=500,
            content={
                "code": "INTERNAL_ERROR",
                "message": "An unexpected error occurred",
                "trace_id": trace_id,
            },
        )

    # ── Correlation-ID middleware ─────────────────────────────────────

    @app.middleware("http")
    async def correlation_id_middleware(request: Request, call_next):  # type: ignore[no-untyped-def]
        correlation_id = request.headers.get("X-Correlation-Id", str(uuid4()))
        structlog.contextvars.clear_contextvars()
        structlog.contextvars.bind_contextvars(correlation_id=correlation_id)
        response = await call_next(request)
        response.headers["X-Correlation-Id"] = correlation_id
        return response

    # ── Routers ───────────────────────────────────────────────────────
    app.include_router(identity_router)
    app.include_router(organizations_router)
    app.include_router(users_router)
    app.include_router(teams_router)
    app.include_router(devices_router)
    app.include_router(roles_router)
    app.include_router(permissions_router)
    app.include_router(api_keys_router)
    app.include_router(oauth_router)

    # ── Health / readiness ────────────────────────────────────────────

    @app.get("/health", tags=["health"])
    async def health() -> dict[str, str]:
        return {"status": "healthy"}

    @app.get("/ready", tags=["health"])
    async def ready() -> dict[str, str]:
        return {"status": "ready"}

    return app


app = create_app()
