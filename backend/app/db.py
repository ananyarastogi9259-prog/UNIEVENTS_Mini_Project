"""Lazy SQLAlchemy session factory with transaction-local Supabase RLS claims."""
from __future__ import annotations
import json
import os
from collections.abc import Generator
from functools import lru_cache
from fastapi import HTTPException, Request
from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import NullPool
from app.core.config import get_settings

def _normalize_database_url(url: str) -> str:
    """Ensure standard PostgreSQL URIs use the installed psycopg v3 driver."""
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://"):]
    return url

@lru_cache
def get_session_factory() -> sessionmaker[Session]:
    url=_normalize_database_url(get_settings().database_url)
    if not url: raise RuntimeError("DATABASE_URL is not configured")
    kwargs: dict = {"autoflush": False, "expire_on_commit": False}
    engine_kwargs: dict = {}
    if url.startswith("postgresql+psycopg://"):
        engine_kwargs["connect_args"] = {"prepare_threshold": None, "connect_timeout": 10}
    if os.getenv("VERCEL"):
        engine_kwargs["poolclass"] = NullPool
    else:
        engine_kwargs["pool_pre_ping"] = True
        engine_kwargs["pool_recycle"] = 300
    return sessionmaker(bind=create_engine(url,**engine_kwargs),**kwargs)

@event.listens_for(Session,"after_begin")
def apply_request_rls_context(session:Session,_transaction,connection):
    if session.info.get("system_access"):
        return
    claims=session.info.get("supabase_claims")
    role="authenticated" if claims else "anon"
    connection.exec_driver_sql(f"SET LOCAL ROLE {role}")
    if claims:
        connection.execute(text("select set_config('request.jwt.claims', :claims, true), set_config('request.jwt.claim.sub', :subject, true)"),{"claims":json.dumps(claims,separators=(",",":")),"subject":claims["sub"]})

def get_db(request:Request)->Generator[Session,None,None]:
    session=get_session_factory()()
    authorization=request.headers.get("authorization")
    if authorization:
        from app.core.security import verify_access_token
        scheme,_,token=authorization.partition(" ")
        if scheme.lower()!="bearer" or not token.strip():
            session.close(); raise HTTPException(status_code=401,detail="Bearer access token required")
        session.info["supabase_claims"]=verify_access_token(token.strip())
    try:
        yield session
    finally:
        session.close()

def get_system_session() -> Session:
    """Trusted internal worker session; never expose as an API dependency."""
    session=get_session_factory()()
    session.info["system_access"]=True
    return session

