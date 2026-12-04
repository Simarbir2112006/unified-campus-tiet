"""Enumerates every mutating route in the app and confirms the ones gated by
require_admin reject unauthenticated and non-admin (student) requests.

This walks the actual FastAPI dependency graph (not a hand-maintained list of
paths) so it keeps catching regressions automatically as routes are added -
if a new admin-only endpoint is added without require_admin, or an existing
one loses it, this test's own "routes discovered" sanity check will drift
and should be revisited.
"""

import re

import pytest
from sqlmodel import Session, delete

from app.db.session import engine
from app.main import app
from app.models.user import User
from app.routers.auth import require_admin

MUTATING_METHODS = {"POST", "PUT", "PATCH", "DELETE"}
STUDENT_EMAIL = "protection.test.student@thapar.edu"


def _depends_on_require_admin(dependant) -> bool:
    if dependant.call is require_admin:
        return True
    return any(_depends_on_require_admin(sub) for sub in dependant.dependencies)


def _admin_gated_routes():
    routes = []
    for route in app.routes:
        methods = getattr(route, "methods", None)
        if not methods:
            continue
        mutating = methods & MUTATING_METHODS
        if not mutating or not _depends_on_require_admin(route.dependant):
            continue
        for method in mutating:
            routes.append((method, route.path))
    return routes


def _fill_path(path: str) -> str:
    return re.sub(r"\{[^}]+\}", "999999999", path)


@pytest.fixture()
def student_token(client):
    client.post(
        "/auth/register",
        json={
            "full_name": "Protection Test Student",
            "email": STUDENT_EMAIL,
            "password": "StudentPass123",
        },
    )
    response = client.post(
        "/auth/login",
        json={"email": STUDENT_EMAIL, "password": "StudentPass123"},
    )
    token = response.json()["access_token"]

    yield token

    with Session(engine) as session:
        session.exec(delete(User).where(User.email == STUDENT_EMAIL))
        session.commit()


def test_admin_gated_routes_are_discovered():
    """Sanity check: fails loudly if route introspection stops finding the
    admin-gated routes we know exist, instead of the real tests below
    silently passing over zero routes."""
    paths = {path for _, path in _admin_gated_routes()}
    assert "/professors" in paths
    assert "/professors/{professor_id}" in paths
    assert "/professors/reimport" in paths
    assert "/societies" in paths
    assert "/societies/{society_id}" in paths
    assert "/societies/reimport" in paths


def test_admin_gated_routes_reject_unauthenticated(client):
    routes = _admin_gated_routes()
    assert routes, "no admin-gated mutating routes found - introspection is broken"

    for method, path in routes:
        response = client.request(method, _fill_path(path), json={})
        assert response.status_code == 401, (
            f"{method} {path} should return 401 with no token, got {response.status_code}"
        )


def test_admin_gated_routes_reject_student(client, student_token):
    routes = _admin_gated_routes()
    headers = {"Authorization": f"Bearer {student_token}"}

    for method, path in routes:
        response = client.request(method, _fill_path(path), json={}, headers=headers)
        assert response.status_code == 403, (
            f"{method} {path} should return 403 for a student, got {response.status_code}"
        )
