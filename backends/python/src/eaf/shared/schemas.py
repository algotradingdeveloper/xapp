"""Common Pydantic models shared across all modules."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class ErrorDetail(BaseModel):
    """A single validation or field-level error detail."""

    field: str
    message: str


class ErrorResponse(BaseModel):
    """Standardized error response returned by all API endpoints on failure."""

    code: str
    message: str
    details: list[ErrorDetail] | None = None
    trace_id: str | None = None


class TokenResponse(BaseModel):
    """Authentication tokens returned after login or token refresh."""

    access_token: str
    refresh_token: str
    expires_in: int = Field(description="Token lifetime in seconds")
    token_type: str = "Bearer"
    mfa_required: bool = False
    mfa_token: str | None = None


class MfaSetupResponse(BaseModel):
    """Information needed to set up multi-factor authentication."""

    secret: str
    qr_code_uri: str
    recovery_codes: list[str]


class CreateApiKeyResponse(BaseModel):
    """Response after creating an API key (full key shown only once)."""

    id: UUID
    name: str
    key: str = Field(description="Full API key; shown only once")
    key_prefix: str
    scopes: list[str]
    expires_at: datetime | None = None


class MessageResponse(BaseModel):
    """Simple message response for operations that return no entity."""

    message: str


class HealthResponse(BaseModel):
    """Health-check response."""

    status: str = "ok"
    version: str = ""
