"""Guest access: a short read-only session behind ALLOW_GUEST_LOGIN.

The write test walks app.routes, so a route added later is covered without
editing this file.
"""

import re
import time
from datetime import date, timedelta

import pytest
from sqlmodel import Session, delete

from app.core.config import Settings
from app.core.security import create_access_token, decode_access_token, guest_limiter, is_guest_token
from app.db.session import engine
from app.main import GUEST_READ_ONLY_DETAIL, SAFE_METHODS, app
from app.models.lost_found import LostFoundReport, ReportType
from app.models.user import User
from app.routers import auth
from app.routers.auth import GUEST_EMAIL, require_admin
from app.routers.professors import get_own_professor
from tests.test_production_readiness import production_settings

# Unsafe methods a guest may still send. Empty: there is no server-side logout.
GUEST_WRITE_ALLOWLIST: set[tuple[str, str]] = set()


def _fill_path(path: str) -> str:
    return re.sub(r"\{[^}]+\}", "999999999", path)


def _depends_on(dependant, targets) -> bool:
    if dependant is None:  # plain Starlette routes such as /docs
        return False
    return dependant.call in targets or any(_depends_on(sub, targets) for sub in dependant.dependencies)


def _routes(methods_filter):
    found = []
    for route in app.routes:
        for method in getattr(route, "methods", None) or ():
            if methods_filter(method, route):
                found.append((method, route.path))
    return found


def _delete_guest():
    with Session(engine) as session:
        session.exec(delete(User).where(User.email == GUEST_EMAIL))
        session.commit()


@pytest.fixture()
def guest_enabled(monkeypatch):
    monkeypatch.setattr(auth, "get_settings", lambda: Settings(allow_guest_login=True, guest_session_minutes=60))
    yield
    _delete_guest()


@pytest.fixture()
def guest_headers(client, guest_enabled):
    response = client.post("/auth/guest")
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_guest_settings_default_off_and_production_still_validates():
    assert Settings().allow_guest_login is False
    assert Settings().guest_session_minutes == 60
    settings = production_settings()  # raises if the validator rejects it
    assert settings.allow_guest_login is False
    assert production_settings(allow_guest_login=True).allow_guest_login is True


def test_guest_login_is_404_when_disabled(client, monkeypatch):
    monkeypatch.setattr(auth, "get_settings", lambda: Settings(allow_guest_login=False))
    assert client.post("/auth/guest").status_code == 404
    assert client.get("/auth/guest-status").json() == {"enabled": False}


def test_guest_login_returns_a_guest_token_with_the_configured_expiry(client, monkeypatch, guest_enabled):
    assert client.get("/auth/guest-status").json() == {"enabled": True}

    first = client.post("/auth/guest").json()
    assert first["user"]["role"] == "guest"
    assert first["user"]["email"] == GUEST_EMAIL
    payload = decode_access_token(first["access_token"])
    assert payload["role"] == "guest"
    assert abs(payload["exp"] - time.time() - 60 * 60) < 60

    # One shared row, reused; a shorter configured session gives a shorter token.
    monkeypatch.setattr(auth, "get_settings", lambda: Settings(allow_guest_login=True, guest_session_minutes=5))
    second = client.post("/auth/guest").json()
    assert second["user"]["id"] == first["user"]["id"]
    assert abs(decode_access_token(second["access_token"])["exp"] - time.time() - 5 * 60) < 60


def test_guest_account_is_unreachable_through_password_flows(client, guest_headers, admin_headers, sample_professors):
    login = client.post("/auth/login", json={"email": GUEST_EMAIL, "password": "anything-at-all"})
    assert login.status_code == 400
    register = client.post(
        "/auth/register", json={"full_name": "Guest", "email": GUEST_EMAIL, "password": "Password123"}
    )
    assert register.status_code in (400, 403)

    guest_id = client.get("/auth/me", headers=guest_headers).json()["id"]
    reset = client.post(f"/admin/users/{guest_id}/reset-password", headers=admin_headers)
    assert reset.status_code == 400
    link = client.post(
        f"/professors/{sample_professors[0].id}/link-user", json={"user_id": guest_id}, headers=admin_headers
    )
    assert link.status_code == 400
    assert client.get("/auth/me", headers=guest_headers).json()["role"] == "guest"


def test_every_unsafe_route_is_forbidden_for_a_guest(client, guest_headers):
    routes = _routes(lambda method, route: method not in SAFE_METHODS)
    assert len(routes) > 30, "route discovery found suspiciously few write routes"

    failures = []
    for method, path in routes:
        if (method, path) in GUEST_WRITE_ALLOWLIST:
            continue
        response = client.request(method, _fill_path(path), json={}, headers=guest_headers)
        if response.status_code != 403 or response.json().get("detail") != GUEST_READ_ONLY_DETAIL:
            failures.append(f"{method} {path} -> {response.status_code}")
    assert not failures, "Guest writes that were not refused:\n" + "\n".join(failures)


def test_guest_cannot_refresh_or_upload(client, guest_headers):
    assert client.post("/auth/refresh", headers=guest_headers).status_code == 403
    upload = client.post(
        "/lost-found/reports",
        headers=guest_headers,
        files={"photo": ("x.jpg", b"\xff\xd8\xff" + b"0" * 1024, "image/jpeg")},
        data={"title": "x"},
    )
    assert upload.status_code == 403


def test_admin_and_professor_management_reads_are_forbidden_for_a_guest(client, guest_headers, sample_professors):
    gated = _routes(
        lambda method, route: method == "GET" and _depends_on(getattr(route, "dependant", None), {require_admin, get_own_professor})
    )
    paths = {path for _, path in gated}
    assert {"/admin/users", "/bookings/admin", "/bookings/requests", "/timetable/admin/versions"} <= paths

    professor_id = sample_professors[0].id
    checks = [path for _, path in gated] + [
        "/professors/me",
        f"/professors/{professor_id}/availability/windows",
        f"/professors/{professor_id}/availability/blackouts",
    ]
    failures = []
    for path in checks:
        status = client.get(_fill_path(path), headers=guest_headers).status_code
        if status != 403:
            failures.append(f"GET {path} -> {status}")
    assert not failures, "\n".join(failures)


def test_user_specific_reads_are_empty_for_a_guest(client, guest_headers):
    assert client.get("/bookings/mine", headers=guest_headers).json() == []
    assert client.get("/notifications/mine", headers=guest_headers).json() == []
    assert client.get("/timetable/groups/1A11/elective-choices", headers=guest_headers).json() == {}
    me = client.get("/auth/me", headers=guest_headers).json()
    assert me["role"] == "guest" and me["email"] == GUEST_EMAIL


def test_public_reads_work_for_a_guest(client, guest_headers, sample_professors):
    professor_id = sample_professors[0].id
    for path in [
        "/professors",
        "/professors/departments",
        f"/professors/{professor_id}",
        f"/professors/{professor_id}/bookable",
        f"/professors/{professor_id}/available-slots",
        "/societies",
        "/societies/categories",
        "/calendar/events",
        "/map/locations",
        "/lost-found/reports",
        "/timetable/groups",
    ]:
        response = client.get(path, headers=guest_headers)
        assert response.status_code == 200, f"GET {path} -> {response.status_code}"


def test_guest_login_is_rate_limited_per_ip(client, guest_enabled):
    statuses = [client.post("/auth/guest").status_code for _ in range(guest_limiter.max_requests + 1)]
    assert statuses[:-1] == [200] * guest_limiter.max_requests
    assert statuses[-1] == 429


def test_exhausted_guest_bucket_does_not_block_login(client, guest_enabled):
    for _ in range(guest_limiter.max_requests + 1):
        client.post("/auth/guest")
    assert client.post("/auth/guest").status_code == 429
    # Wrong password is a 401 from the login handler; a 429 would mean the shared bucket.
    response = client.post("/auth/login", json={"email": "nobody@thapar.edu", "password": "wrong-password-1"})
    assert response.status_code != 429


def test_expired_guest_token_is_rejected(client, guest_headers):
    guest_id = client.get("/auth/me", headers=guest_headers).json()["id"]
    expired = create_access_token(guest_id, {"role": "guest"}, expires_delta=timedelta(minutes=-1))
    assert client.get("/auth/me", headers={"Authorization": f"Bearer {expired}"}).status_code == 401


def test_is_guest_token_only_matches_valid_guest_bearer_tokens():
    guest = create_access_token(1, {"role": "guest"})
    student = create_access_token(1, {"role": "student"})
    assert is_guest_token(f"Bearer {guest}")
    assert is_guest_token(f"bearer {guest}")
    for header in [None, "", "Bearer", f"Basic {guest}", f"Bearer {student}", "Bearer not-a-jwt"]:
        assert not is_guest_token(header)


def test_guest_never_sees_a_reporters_contact_details(client, guest_headers, student_headers):
    with Session(engine) as session:
        report = LostFoundReport(type=ReportType.LOST, item_name="Guest test bag", description="x", location="Library",
                                 date=date(2026, 9, 1), reporter_name="Private Person", roll_number="1",
                                 contact_number="9999999999")
        session.add(report)
        session.commit()
        report_id = report.id
    try:
        seen = client.get(f"/lost-found/reports/{report_id}", headers=guest_headers)
        assert seen.status_code == 200
        assert "9999999999" not in seen.text and "Private Person" not in seen.text
        assert client.get(f"/lost-found/reports/{report_id}", headers=student_headers).json()["contact_number"] == "9999999999"
    finally:
        with Session(engine) as session:
            session.exec(delete(LostFoundReport).where(LostFoundReport.id == report_id))
            session.commit()
