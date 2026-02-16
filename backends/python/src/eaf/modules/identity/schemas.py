"""Pydantic request/response schemas for the identity (auth) module."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    """Request to register a new user account."""

    email: EmailStr
    username: str = Field(min_length=3, max_length=100)
    password: str = Field(min_length=8, max_length=128)
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    organization_name: str | None = Field(default=None, min_length=2, max_length=200)


class LoginRequest(BaseModel):
    """Request to authenticate with email and password."""

    email: EmailStr
    password: str
    device_info: dict[str, Any] | None = None


class RefreshTokenRequest(BaseModel):
    """Request to refresh an expired access token."""

    refresh_token: str


class ChangePasswordRequest(BaseModel):
    """Request to change the authenticated user's password."""

    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


class ForgotPasswordRequest(BaseModel):
    """Request to initiate a password-reset flow."""

    email: EmailStr


class ResetPasswordRequest(BaseModel):
    """Request to reset a password using a valid reset token."""

    token: str
    new_password: str = Field(min_length=8, max_length=128)


class MfaVerifyRequest(BaseModel):
    """Request to verify an MFA code during login."""

    code: str = Field(min_length=6, max_length=10)
    mfa_token: str
