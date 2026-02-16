"""FastAPI router for the identity (auth) module."""

from __future__ import annotations

from fastapi import APIRouter, Depends, status

from eaf.core.config import Settings, get_settings
from eaf.core.dependencies import AuthenticatedUser, DbSession
from eaf.modules.identity.repository import IdentityRepository
from eaf.modules.identity.schemas import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    MfaVerifyRequest,
    RefreshTokenRequest,
    RegisterRequest,
    ResetPasswordRequest,
)
from eaf.modules.identity.service import IdentityService
from eaf.modules.users.schemas import UserResponse
from eaf.shared.schemas import MfaSetupResponse, MessageResponse, TokenResponse

router = APIRouter(prefix="/api/v1/auth", tags=["identity"])


def _get_service(session: DbSession, settings: Settings = Depends(get_settings)) -> IdentityService:
    return IdentityService(IdentityRepository(session), settings)


# ── Registration & Login ─────────────────────────────────────────────────


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(
    body: RegisterRequest,
    session: DbSession,
    settings: Settings = Depends(get_settings),
) -> TokenResponse:
    """Register a new user account, optionally creating an organization."""
    service = IdentityService(IdentityRepository(session), settings)
    return await service.register(body, session)


@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest, service: IdentityService = Depends(_get_service)) -> TokenResponse:
    """Authenticate with email and password."""
    return await service.login(body)


@router.post("/logout", response_model=MessageResponse, status_code=status.HTTP_200_OK)
async def logout(
    user: AuthenticatedUser,
    service: IdentityService = Depends(_get_service),
) -> MessageResponse:
    """Revoke all refresh tokens for the authenticated user."""
    await service.logout(user.user_id)
    return MessageResponse(message="Logged out successfully")


# ── Token refresh ────────────────────────────────────────────────────────


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(
    body: RefreshTokenRequest,
    service: IdentityService = Depends(_get_service),
) -> TokenResponse:
    """Exchange a valid refresh token for a new token pair."""
    return await service.refresh(body.refresh_token)


# ── MFA ──────────────────────────────────────────────────────────────────


@router.post("/mfa/setup", response_model=MfaSetupResponse)
async def setup_mfa(
    user: AuthenticatedUser,
    service: IdentityService = Depends(_get_service),
) -> MfaSetupResponse:
    """Generate a TOTP secret and recovery codes for MFA enrollment."""
    return await service.setup_mfa(user.user_id)


@router.post("/mfa/enable", response_model=MessageResponse)
async def enable_mfa(
    code: str,
    user: AuthenticatedUser,
    service: IdentityService = Depends(_get_service),
) -> MessageResponse:
    """Confirm MFA setup by verifying a TOTP code."""
    await service.enable_mfa(user.user_id, code)
    return MessageResponse(message="MFA enabled successfully")


@router.post("/mfa/disable", response_model=MessageResponse)
async def disable_mfa(
    user: AuthenticatedUser,
    service: IdentityService = Depends(_get_service),
) -> MessageResponse:
    """Disable MFA for the authenticated user."""
    await service.disable_mfa(user.user_id)
    return MessageResponse(message="MFA disabled successfully")


@router.post("/mfa/verify", response_model=TokenResponse)
async def verify_mfa(
    body: MfaVerifyRequest,
    service: IdentityService = Depends(_get_service),
) -> TokenResponse:
    """Complete MFA verification during login."""
    return await service.verify_mfa(body)


# ── Current user ─────────────────────────────────────────────────────────


@router.get("/me", response_model=UserResponse)
async def get_me(
    user: AuthenticatedUser,
    service: IdentityService = Depends(_get_service),
) -> UserResponse:
    """Return the authenticated user's profile."""
    u = await service.get_me(user.user_id)
    return UserResponse.model_validate(u, from_attributes=True)


# ── Password management ──────────────────────────────────────────────────


@router.post("/password/change", response_model=MessageResponse)
async def change_password(
    body: ChangePasswordRequest,
    user: AuthenticatedUser,
    service: IdentityService = Depends(_get_service),
) -> MessageResponse:
    """Change the authenticated user's password."""
    await service.change_password(user.user_id, body)
    return MessageResponse(message="Password changed successfully")


@router.post("/password/forgot", response_model=MessageResponse)
async def forgot_password(body: ForgotPasswordRequest) -> MessageResponse:
    """Initiate a password-reset flow (sends email)."""
    # In a production implementation this would dispatch an email event.
    return MessageResponse(message="If an account with that email exists, a reset link has been sent")


@router.post("/password/reset", response_model=MessageResponse)
async def reset_password(body: ResetPasswordRequest) -> MessageResponse:
    """Reset a password using a valid reset token."""
    # In a production implementation this would validate the token and update the password.
    return MessageResponse(message="Password has been reset successfully")
