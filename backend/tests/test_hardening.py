"""Phase 4 hardening: token refresh, production secret guard, write rate
limit, CORS."""
import time

import pytest

from app.core.config import Settings, get_settings
from app.core.security import create_access_token, decode_access_token, write_limiter


def test_refresh_issues_new_token_and_keeps_auth_time(client, student_headers):
    old = student_headers["Authorization"].split()[1]
    res = client.post("/auth/refresh", headers=student_headers)
    assert res.status_code == 200
    new = res.json()["access_token"]
    assert decode_access_token(new)["auth_time"] == decode_access_token(old)["auth_time"]
    assert client.get("/auth/me", headers={"Authorization": f"Bearer {new}"}).status_code == 200


def test_refresh_refused_after_max_session_age(client, student_headers):
    user_id = client.get("/auth/me", headers=student_headers).json()["id"]
    stale = create_access_token(subject=user_id, extra_data={"auth_time": 0})
    res = client.post("/auth/refresh", headers={"Authorization": f"Bearer {stale}"})
    assert res.status_code == 401


def test_refresh_requires_a_valid_token(client):
    assert client.post("/auth/refresh").status_code == 401
    assert client.post("/auth/refresh", headers={"Authorization": "Bearer nope"}).status_code == 401


def test_production_refuses_default_or_short_secret():
    with pytest.raises(ValueError):
        Settings(environment="production")
    with pytest.raises(ValueError):
        Settings(environment="production", secret_key="short")
    assert Settings(environment="production", secret_key="x" * 32).secret_key == "x" * 32
    assert Settings(environment="development").secret_key  # dev default still allowed


def test_report_creation_is_rate_limited_per_user(client, student_headers):
    me = client.get("/auth/me", headers=student_headers).json()["id"]
    write_limiter.records[f"write_{me}"] = [time.time()] * write_limiter.max_requests
    res = client.post("/lost-found/reports", data={}, headers=student_headers)
    assert res.status_code == 429


def test_cors_allows_only_configured_origin(client):
    preflight = {"Access-Control-Request-Method": "GET", "Access-Control-Request-Headers": "authorization"}
    origin = get_settings().cors_origin_list[0]
    allowed = client.options("/auth/me", headers={"Origin": origin, **preflight})
    assert allowed.headers.get("access-control-allow-origin") == origin
    blocked = client.options("/auth/me", headers={"Origin": "http://evil.example", **preflight})
    assert "access-control-allow-origin" not in blocked.headers
