"""FastAPI router for the OAuth / OIDC module (stub implementation)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Request, status
from fastapi.responses import JSONResponse

router = APIRouter(tags=["oauth"])

# ── Well-known endpoints ─────────────────────────────────────────────────


@router.get("/.well-known/openid-configuration")
async def openid_configuration(request: Request) -> dict[str, Any]:
    """Return a minimal OIDC discovery document."""
    base_url = str(request.base_url).rstrip("/")
    return {
        "issuer": base_url,
        "authorization_endpoint": f"{base_url}/api/v1/oauth/authorize",
        "token_endpoint": f"{base_url}/api/v1/oauth/token",
        "revocation_endpoint": f"{base_url}/api/v1/oauth/revoke",
        "jwks_uri": f"{base_url}/.well-known/jwks.json",
        "response_types_supported": ["code"],
        "subject_types_supported": ["public"],
        "id_token_signing_alg_values_supported": ["RS256"],
        "scopes_supported": ["openid", "profile", "email"],
        "token_endpoint_auth_methods_supported": ["client_secret_basic", "client_secret_post"],
        "grant_types_supported": ["authorization_code", "refresh_token"],
    }


@router.get("/.well-known/jwks.json")
async def jwks() -> dict[str, list]:
    """Return an empty JSON Web Key Set."""
    return {"keys": []}


# ── OAuth endpoints ──────────────────────────────────────────────────────


@router.get("/api/v1/oauth/authorize")
async def oauth_authorize() -> JSONResponse:
    """OAuth 2.0 authorization endpoint (not yet implemented)."""
    return JSONResponse(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        content={"error": "not_implemented"},
    )


@router.post("/api/v1/oauth/token")
async def oauth_token() -> JSONResponse:
    """OAuth 2.0 token endpoint (not yet implemented)."""
    return JSONResponse(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        content={"error": "not_implemented"},
    )


@router.post("/api/v1/oauth/revoke", status_code=status.HTTP_200_OK)
async def oauth_revoke() -> dict[str, str]:
    """OAuth 2.0 token revocation endpoint (RFC 7009 - always returns 200)."""
    return {}
