import os
os.environ.setdefault("SUPABASE_URL","https://example.supabase.co")
os.environ.setdefault("DATABASE_URL","postgresql+psycopg://unused:unused@localhost:5432/unused")

import jwt
import pytest
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from fastapi import HTTPException
from app.core import security
from app.main import app, health
from app.ml.smart_search.service import rank_events
from app.ml.recommendations.service import recommend_events
from app.ml.performance_analyzer.service import analyze_events
from app.schemas.api import EventCreate
from app.models.entities import Base, EventType



def test_health_and_api_contract_are_registered():
    paths=set(app.openapi()["paths"])
    assert "/health" in paths
    assert "/api/v1/auth/me" in paths
    assert "/api/v1/admin/events/{event_id}/approve" in paths
    assert "/api/v1/organizer/events/{event_id}/attendance" in paths
    assert "/api/v1/student/recommendations" in paths
    assert "/api/v1/admin/categories" in paths
    assert "/api/v1/admin/audit-logs" in paths
    assert health()=={"status":"ok"}

def test_sqlalchemy_maps_the_full_database_contract():
    assert len(Base.metadata.tables)==15
    assert {"users","clubs","events","registrations","notifications","admin_audit_logs"} <= set(Base.metadata.tables)

def test_protected_endpoint_uses_standard_401_envelope():
    with pytest.raises(HTTPException) as error: security.get_current_user(credentials=None,db=None)
    assert error.value.status_code==401


def test_supabase_hs256_token_claims_are_verified(monkeypatch):
    now=datetime.now(timezone.utc)
    secret="test-secret-that-is-long-enough-for-hs256-tests"
    settings=SimpleNamespace(supabase_jwt_secret=secret,jwks_url="",jwt_issuer="https://sample.supabase.co/auth/v1",supabase_jwt_audience="authenticated",jwt_clock_skew_seconds=0)
    monkeypatch.setattr(security,"get_settings",lambda:settings)
    token=jwt.encode({"sub":"2f84f485-a55c-4501-83e9-4e85104e5ce7","iss":settings.jwt_issuer,"aud":"authenticated","role":"authenticated","iat":now,"exp":now+timedelta(minutes=5)},secret,algorithm="HS256")
    assert security.verify_access_token(token)["sub"]=="2f84f485-a55c-4501-83e9-4e85104e5ce7"


def test_invalid_audience_is_rejected(monkeypatch):
    now=datetime.now(timezone.utc)
    secret="test-secret-that-is-long-enough-for-hs256-tests"
    settings=SimpleNamespace(supabase_jwt_secret=secret,jwks_url="",jwt_issuer="https://sample.supabase.co/auth/v1",supabase_jwt_audience="authenticated",jwt_clock_skew_seconds=0)
    monkeypatch.setattr(security,"get_settings",lambda:settings)
    token=jwt.encode({"sub":"2f84f485-a55c-4501-83e9-4e85104e5ce7","iss":settings.jwt_issuer,"aud":"other","role":"authenticated","iat":now,"exp":now+timedelta(minutes=5)},secret,algorithm="HS256")
    with pytest.raises(HTTPException) as error: security.verify_access_token(token)
    assert error.value.status_code==401


def test_smart_search_ranks_matching_event_first():
    events=[{"id":"1","search_text":"beginner python programming workshop"},{"id":"2","search_text":"classical music concert"}]
    assert rank_events("python workshop",events)[0]["id"]=="1"


def test_new_student_recommendation_has_non_model_fallback():
    events=[{"id":"1","search_text":"python workshop","start_at":"2026-12-10","registered_count":8},{"id":"2","search_text":"art show","start_at":"2026-12-11","registered_count":2}]
    result=recommend_events(events,[],[],limit=1)
    assert result and result[0]["reason"]=="Popular upcoming event"


def test_analyzer_does_not_train_on_too_little_history():
    result=analyze_events([],minimum_history=20)
    assert result["history_count"]==0
    assert not result["estimates"]
    assert result["evaluation"] is None

def test_performance_regression_uses_pre_event_inputs_when_history_is_sufficient():
    now=datetime.now(timezone.utc)
    history=[]
    for i in range(12):
        start=now-timedelta(days=40-i*2)
        history.append({"event_id":str(i),"registrations":10+i,"attendance":8+i//2,"capacity_utilization":(10+i)/50,"average_rating":3.5,"capacity":50,"category_id":str(i%3),"event_type":"IN_PERSON","start_at":start,"end_at":start+timedelta(hours=2)})
    future=[{"event_id":"upcoming","capacity":40,"category_id":"1","event_type":"ONLINE","start_at":now+timedelta(days=10),"end_at":now+timedelta(days=10,hours=2)}]
    result=analyze_events(history,future,minimum_history=8)
    assert result["evaluation"] is not None
    assert "registrations" not in result["evaluation"]["feature_names"]
    assert result["estimates"][0]["estimated_registrations"]<=40


def test_event_schema_requires_location_for_event_type():
    now=datetime.now(timezone.utc)
    with pytest.raises(ValueError):
        EventCreate(title="Workshop",description="A learning session",category_id="00000000-0000-0000-0000-000000000001",club_id="00000000-0000-0000-0000-000000000002",event_type=EventType.IN_PERSON,start_at=now+timedelta(days=2),end_at=now+timedelta(days=2,hours=1),registration_deadline=now+timedelta(days=1),capacity=10)


def test_rls_migrations_allow_self_full_name_and_scoped_organizer_user_reads():
    from pathlib import Path
    migrations_dir=Path(__file__).resolve().parents[2]/"database"/"migrations"
    rls_sql=(migrations_dir/"0002_row_level_security.sql").read_text(encoding="utf-8")
    backend_policies_sql=(migrations_dir/"0004_backend_policies.sql").read_text(encoding="utf-8")
    assert "grant update (full_name) on public.users to authenticated;" in rls_sql
    assert "revoke update (full_name) on public.users from authenticated;" not in rls_sql
    assert "create or replace function private.can_organizer_read_user(target_user uuid)" in backend_policies_sql
    assert "security definer set search_path = ''" in backend_policies_sql
    assert "create policy users_read_by_approved_organizer on public.users" in backend_policies_sql

