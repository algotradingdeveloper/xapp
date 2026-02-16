"""Business logic for the identity (auth) module."""

from __future__ import annotations

import hashlib
import secrets
from datetime import UTC, datetime
from uuid import UUID

import pyotp
import structlog

from eaf.core.config import Settings
from eaf.core.exceptions import (
    AccountDisabledError,
    ConflictError,
    InvalidCredentialsError,
    MfaRequiredError,
    NotFoundError,
    TokenExpiredError,
    TokenInvalidError,
    UnauthorizedError,
)
from eaf.core.security import (
    create_access_token,
    create_mfa_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from eaf.modules.identity.repository import IdentityRepository
from eaf.modules.identity.schemas import (
    ChangePasswordRequest,
    LoginRequest,
    MfaVerifyRequest,
    RegisterRequest,
)
from eaf.modules.organizations.models import Organization
from eaf.modules.users.models import User
from eaf.shared.schemas import MfaSetupResponse, TokenResponse

logger = structlog.get_logger(__name__)


class IdentityService:
    """Handles user registration, authentication, MFA, and token management."""

    def __init__(self, repo: IdentityRepository, settings: Settings) -> None:
        self._repo = repo
        self._settings = settings

    # ── Registration ──────────────────────────────────────────────────

    async def register(self, request: RegisterRequest, session) -> TokenResponse:  # type: ignore[no-untyped-def]
        """Register a new user, optionally creating an organization."""
        # Check uniqueness
        if await self._repo.get_user_by_email(request.email):
            raise ConflictError("A user with this email already exists")
        if await self._repo.get_user_by_username(request.username):
            raise ConflictError("A user with this username already exists")

        # Create organization if requested
        org: Organization
        if request.organization_name:
            slug = request.organization_name.lower().replace(" ", "-")
            org = Organization(
                name=request.organization_name,
                slug=slug,
                display_name=request.organization_name,
            )
            session.add(org)
            await session.flush()
        else:
            # Create a default personal org
            slug = request.username.lower()
            org = Organization(
                name=f"{request.username}'s Organization",
                slug=slug,
                display_name=f"{request.username}'s Organization",
            )
            session.add(org)
            await session.flush()

        # Create user
        user = User(
            organization_id=org.id,
            username=request.username,
            email=request.email,
            first_name=request.first_name,
            last_name=request.last_name,
            is_active=True,
        )
        session.add(user)
        await session.flush()

        # Create credential
        pwd_hash = hash_password(request.password)
        await self._repo.create_credential(user.id, pwd_hash)

        # Generate tokens
        return await self._issue_tokens(user)

    # ── Login ─────────────────────────────────────────────────────────

    async def login(self, request: LoginRequest) -> TokenResponse:
        """Authenticate a user with email/password; handle MFA if enabled."""
        user = await self._repo.get_user_by_email(request.email)
        if not user:
            raise InvalidCredentialsError()

        if not user.is_active:
            raise AccountDisabledError()

        credential = await self._repo.get_credential_by_user_id(user.id)
        if not credential or not verify_password(request.password, credential.password_hash):
            raise InvalidCredentialsError()

        # MFA check
        if user.mfa_enabled:
            mfa_token = create_mfa_token(user.id, settings=self._settings)
            raise MfaRequiredError(mfa_token=mfa_token)

        return await self._issue_tokens(user, device_info=request.device_info)

    # ── MFA verification ──────────────────────────────────────────────

    async def verify_mfa(self, request: MfaVerifyRequest) -> TokenResponse:
        """Complete MFA verification and return full authentication tokens."""
        payload = decode_token(request.mfa_token, settings=self._settings, expected_type="mfa")
        user_id = UUID(payload["sub"])
        user = await self._repo.get_user_by_id(user_id)
        if not user or not user.mfa_secret:
            raise UnauthorizedError("Invalid MFA session")

        totp = pyotp.TOTP(user.mfa_secret)
        if not totp.verify(request.code, valid_window=1):
            raise TokenInvalidError("Invalid MFA code")

        return await self._issue_tokens(user)

    # ── MFA setup ─────────────────────────────────────────────────────

    async def setup_mfa(self, user_id: UUID) -> MfaSetupResponse:
        """Generate a TOTP secret and recovery codes for MFA enrollment."""
        user = await self._repo.get_user_by_id(user_id)
        if not user:
            raise NotFoundError(resource="User")

        secret = pyotp.random_base32()
        totp = pyotp.TOTP(secret)
        uri = totp.provisioning_uri(name=user.email, issuer_name=self._settings.mfa_issuer)

        recovery_codes = [secrets.token_hex(4) for _ in range(self._settings.mfa_recovery_codes_count)]

        await self._repo.set_mfa_secret(user_id, secret)

        return MfaSetupResponse(secret=secret, qr_code_uri=uri, recovery_codes=recovery_codes)

    async def enable_mfa(self, user_id: UUID, code: str) -> None:
        """Confirm MFA setup by verifying a TOTP code."""
        user = await self._repo.get_user_by_id(user_id)
        if not user or not user.mfa_secret:
            raise NotFoundError(resource="User")

        totp = pyotp.TOTP(user.mfa_secret)
        if not totp.verify(code, valid_window=1):
            raise TokenInvalidError("Invalid MFA code")

        await self._repo.enable_mfa(user_id)

    async def disable_mfa(self, user_id: UUID) -> None:
        """Disable MFA for a user."""
        await self._repo.disable_mfa(user_id)

    # ── Token refresh ─────────────────────────────────────────────────

    async def refresh(self, raw_refresh_token: str) -> TokenResponse:
        """Exchange a refresh token for a new access + refresh token pair."""
        token_hash = hashlib.sha256(raw_refresh_token.encode()).hexdigest()
        stored = await self._repo.get_refresh_token_by_hash(token_hash)
        if not stored:
            raise TokenInvalidError("Refresh token not found or revoked")

        if stored.expires_at.replace(tzinfo=None) < datetime.now(UTC).replace(tzinfo=None):
            await self._repo.revoke_refresh_token(stored.id)
            raise TokenExpiredError("Refresh token has expired")

        # Revoke the old token (rotation)
        await self._repo.revoke_refresh_token(stored.id)

        user = await self._repo.get_user_by_id(stored.user_id)
        if not user:
            raise UnauthorizedError("User no longer exists")

        return await self._issue_tokens(user)

    # ── Logout ────────────────────────────────────────────────────────

    async def logout(self, user_id: UUID) -> None:
        """Revoke all refresh tokens for the user."""
        await self._repo.revoke_all_user_tokens(user_id)

    # ── Password management ───────────────────────────────────────────

    async def change_password(self, user_id: UUID, request: ChangePasswordRequest) -> None:
        """Change the current user's password."""
        credential = await self._repo.get_credential_by_user_id(user_id)
        if not credential:
            raise NotFoundError(resource="UserCredential")
        if not verify_password(request.current_password, credential.password_hash):
            raise InvalidCredentialsError("Current password is incorrect")

        new_hash = hash_password(request.new_password)
        await self._repo.update_credential_hash(user_id, new_hash)
        # Invalidate all existing refresh tokens
        await self._repo.revoke_all_user_tokens(user_id)

    # ── Get current user ──────────────────────────────────────────────

    async def get_me(self, user_id: UUID) -> User:
        """Return the current user's profile."""
        user = await self._repo.get_user_by_id(user_id)
        if not user:
            raise NotFoundError(resource="User")
        return user

    # ── Internal helpers ──────────────────────────────────────────────

    async def _issue_tokens(
        self,
        user: User,
        device_info: dict | None = None,
    ) -> TokenResponse:
        """Create an access token + refresh token pair for the given user."""
        access_token = create_access_token(
            user_id=user.id,
            organization_id=user.organization_id,
            settings=self._settings,
            is_super_admin=user.is_super_admin,
        )
        raw_refresh, refresh_hash, refresh_expires = create_refresh_token(
            user_id=user.id,
            settings=self._settings,
        )
        await self._repo.create_refresh_token(
            user_id=user.id,
            token_hash=refresh_hash,
            expires_at=refresh_expires,
            device_info=device_info,
        )
        return TokenResponse(
            access_token=access_token,
            refresh_token=raw_refresh,
            expires_in=self._settings.jwt_access_token_expire_minutes * 60,
        )
