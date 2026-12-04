"""Supabase JWT verification and database-backed role dependencies."""
from __future__ import annotations
from functools import lru_cache
from uuid import UUID
import jwt
from fastapi import Depends, HTTPException, Security, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.config import get_settings
from app.db import get_db
from app.models.entities import AppRole, User

bearer_scheme=HTTPBearer(auto_error=False,scheme_name="SupabaseAccessToken")

@lru_cache
def _jwks_client(url: str) -> PyJWKClient:
    return PyJWKClient(url, cache_jwk_set=True, lifespan=300, timeout=5)

def verify_access_token(token: str) -> dict:
    settings = get_settings()
    try:
        header = jwt.get_unverified_header(token)
        algorithm = header.get("alg")
        if settings.supabase_jwt_secret:
            if algorithm != "HS256":
                raise jwt.InvalidAlgorithmError("Unexpected signing algorithm")
            key, algorithms = settings.supabase_jwt_secret, ["HS256"]
        else:
            if not settings.jwks_url:
                raise HTTPException(status_code=503, detail="JWT verification is not configured")
            if algorithm not in {"ES256", "RS256", "EdDSA"}:
                raise jwt.InvalidAlgorithmError("Unsupported Supabase signing algorithm")
            key = _jwks_client(settings.jwks_url).get_signing_key_from_jwt(token).key
            algorithms = [algorithm]
        if not settings.jwt_issuer:
            raise HTTPException(status_code=503, detail="SUPABASE_URL is required for issuer validation")
        claims=jwt.decode(token, key, algorithms=algorithms, issuer=settings.jwt_issuer,
                          audience=settings.supabase_jwt_audience, leeway=settings.jwt_clock_skew_seconds,
                          options={"require": ["exp", "iat", "sub", "iss", "aud"]})
        if claims.get("role")!="authenticated":
            raise jwt.InvalidTokenError("User access token must have the authenticated role")
        return claims
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired access token") from exc

def get_current_user(credentials: HTTPAuthorizationCredentials|None=Security(bearer_scheme), db: Session = Depends(get_db)) -> User:
    if credentials is None or credentials.scheme.lower()!="bearer":
        raise HTTPException(status_code=401, detail="Bearer access token required")
    claims = verify_access_token(credentials.credentials.strip())
    try:
        user_id = UUID(claims["sub"])
    except (KeyError, ValueError, TypeError) as exc:
        raise HTTPException(status_code=401, detail="Token subject is invalid") from exc
    user = db.scalar(select(User).where(User.id == user_id))
    if user is None or not user.is_active:
        raise HTTPException(status_code=401, detail="Account is unavailable")
    return user

def require_roles(*roles: AppRole):
    def dependency(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status_code=403, detail="You are not authorized to perform this action")
        return user
    return dependency
def get_optional_current_user(credentials: HTTPAuthorizationCredentials|None=Security(bearer_scheme), db: Session = Depends(get_db)) -> User | None:
    if credentials is None:
        return None
    if credentials.scheme.lower()!="bearer":
        raise HTTPException(status_code=401, detail="Bearer access token required")
    claims = verify_access_token(credentials.credentials.strip())
    try:
        user_id = UUID(claims["sub"])
    except (KeyError, ValueError, TypeError) as exc:
        raise HTTPException(status_code=401, detail="Token subject is invalid") from exc
    user = db.scalar(select(User).where(User.id == user_id))
    if user is None or not user.is_active:
        raise HTTPException(status_code=401, detail="Account is unavailable")
    return user
