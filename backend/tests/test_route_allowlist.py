"""Enumerates every route in the app and fails if any route outside an
explicit public allowlist is reachable without a token. This is the backstop
against someone adding a new endpoint and forgetting auth - it should fail
loudly the moment that happens, rather than relying on each router's own
tests to catch it.
"""

import re

PUBLIC_ROUTES = {
    ("GET", "/"),
    ("GET", "/health"),
    ("GET", "/uploads/{filename}"),  # images are public by design
    ("POST", "/auth/register"),
    ("POST", "/auth/login"),
    ("POST", "/auth/set-password"),  # the single-use token is the credential
    ("GET", "/auth/guest-status"),
    ("POST", "/auth/guest"),  # 404 unless ALLOW_GUEST_LOGIN; issues a read-only token
    # FastAPI's own auto-generated docs - not application data.
    ("GET", "/docs"),
    ("GET", "/docs/oauth2-redirect"),
    ("GET", "/redoc"),
    ("GET", "/openapi.json"),
}


def _fill_path(path: str) -> str:
    return re.sub(r"\{[^}]+\}", "999999999", path)


def _all_app_routes():
    from app.main import app

    routes = []
    for route in app.routes:
        methods = getattr(route, "methods", None)
        if not methods:
            continue  # e.g. the /uploads static files Mount, not a real endpoint
        for method in methods:
            if method == "HEAD":
                continue
            routes.append((method, route.path))
    return routes


def test_only_allowlisted_routes_are_public(client):
    routes = _all_app_routes()
    assert len(routes) > len(PUBLIC_ROUTES), "route discovery found suspiciously few routes"

    failures = []
    for method, path in routes:
        if (method, path) in PUBLIC_ROUTES:
            continue

        response = client.request(method, _fill_path(path), json={})
        if response.status_code != 401:
            failures.append(f"{method} {path} -> {response.status_code} (expected 401)")

    assert not failures, "Unauthenticated-reachable routes not in the allowlist:\n" + "\n".join(
        failures
    )
