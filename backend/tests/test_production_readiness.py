import json
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from fastapi import HTTPException
from sqlmodel import Session, SQLModel, create_engine

from app.core.config import DEV_DATABASE_URL, DEV_SECRET_KEY, Settings
from app.main import health
from app.models.professor import Professor
from app.models.user import User
from app.routers import auth
from app.schemas.user import UserCreate

PRODUCTION_DATABASE_URL = "postgresql://ucms:secret@db.example.test/campus"


def production_settings(**overrides):
    values = {
        "environment": "production",
        "secret_key": "p" * 40,
        "database_url": PRODUCTION_DATABASE_URL,
        "cors_origins": "https://ucms.pages.dev",
        "image_storage_backend": "s3",
        "s3_endpoint_url": "https://project-ref.storage.supabase.co/storage/v1/s3",
        "s3_region": "eu-west-1",
        "s3_bucket": "ucms-images",
        "s3_access_key_id": "test-access-key",
        "s3_secret_access_key": "test-secret-key",
    }
    values.update(overrides)
    return Settings(**values)


def test_health_returns_ok_when_database_is_available(monkeypatch):
    import app.main as main

    connection = MagicMock()
    connection.__enter__.return_value = connection
    monkeypatch.setattr(main.engine, "connect", lambda: connection)
    response = health()

    assert response.status_code == 200
    assert json.loads(response.body) == {"status": "ok"}
    connection.execute.assert_called_once()


def test_health_returns_503_without_exposing_database_error(monkeypatch):
    import app.main as main

    def unavailable_connection():
        raise RuntimeError("database credentials should not be returned")

    monkeypatch.setattr(main.engine, "connect", unavailable_connection)
    response = health()

    assert response.status_code == 503
    assert json.loads(response.body) == {"status": "unavailable"}
    assert "credentials" not in response.body.decode()


def test_production_requires_a_non_default_long_secret():
    with pytest.raises(ValueError, match="SECRET_KEY"):
        production_settings(secret_key=DEV_SECRET_KEY)
    with pytest.raises(ValueError, match="SECRET_KEY"):
        production_settings(secret_key="too-short")


def test_production_requires_a_configured_postgresql_url():
    for database_url in (
        DEV_DATABASE_URL,
        "sqlite:///campus.db",
        "postgresql://db.example.test/campus",
        "postgresql://ucms:secret@/campus",
        "postgresql://ucms:secret@localhost/campus",
        "postgresql://ucms:secret@db/campus",
    ):
        with pytest.raises(ValueError, match="DATABASE_URL"):
            production_settings(database_url=database_url)

    assert production_settings().database_url == PRODUCTION_DATABASE_URL


def test_production_requires_private_s3_configuration():
    with pytest.raises(ValueError, match="IMAGE_STORAGE_BACKEND"):
        production_settings(image_storage_backend="local")
    with pytest.raises(ValueError, match="S3 endpoint"):
        production_settings(s3_secret_access_key="")
    with pytest.raises(ValueError, match="S3 endpoint"):
        production_settings(s3_region="")


@pytest.mark.parametrize(
    "origin",
    [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://[::1]:5173",
        "http://ucms.example.test",
        "https://ucms.pages.dev/",
        "localhost:5173",
        "*",
    ],
)
def test_production_rejects_insecure_or_malformed_cors_origins(origin):
    with pytest.raises(ValueError, match="CORS_ORIGINS"):
        production_settings(cors_origins=origin)


def test_registration_setting_defaults_by_environment():
    assert Settings().allow_self_registration is True
    assert production_settings().allow_self_registration is False
    assert production_settings(allow_self_registration=True).allow_self_registration is True
    normalized = production_settings(environment="Production")
    assert normalized.environment == "production"
    assert normalized.allow_self_registration is False


def test_registration_setting_can_be_overridden_from_environment(monkeypatch):
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("SECRET_KEY", "p" * 40)
    monkeypatch.setenv("DATABASE_URL", PRODUCTION_DATABASE_URL)
    monkeypatch.setenv("CORS_ORIGINS", "https://ucms.pages.dev")
    monkeypatch.setenv("IMAGE_STORAGE_BACKEND", "s3")
    monkeypatch.setenv("S3_ENDPOINT_URL", "https://project-ref.storage.supabase.co/storage/v1/s3")
    monkeypatch.setenv("S3_REGION", "eu-west-1")
    monkeypatch.setenv("S3_BUCKET", "ucms-images")
    monkeypatch.setenv("S3_ACCESS_KEY_ID", "test-access-key")
    monkeypatch.setenv("S3_SECRET_ACCESS_KEY", "test-secret-key")
    monkeypatch.delenv("ALLOW_SELF_REGISTRATION", raising=False)
    assert Settings().allow_self_registration is False

    monkeypatch.setenv("ALLOW_SELF_REGISTRATION", "true")
    assert Settings().allow_self_registration is True


def test_registration_returns_403_when_disabled(monkeypatch):
    monkeypatch.setattr(auth, "get_settings", lambda: production_settings())

    with pytest.raises(HTTPException) as error:
        auth.register(
            UserCreate(
                full_name="Test Student",
                email="tstudent_be23@thapar.edu",
                password="Password123!",
            ),
            request=None,
            session=None,
        )

    assert error.value.status_code == 403
    assert error.value.detail == "Self-registration is disabled."


def test_development_registration_still_creates_a_student(monkeypatch):
    monkeypatch.setattr(auth, "get_settings", lambda: Settings())
    engine = create_engine("sqlite://")
    SQLModel.metadata.create_all(engine, tables=[User.__table__, Professor.__table__])
    request = SimpleNamespace(client=SimpleNamespace(host="development-registration-test"))
    try:
        with Session(engine) as session:
            response = auth.register(
                UserCreate(
                    full_name="Development Student",
                    email="devstudent_be23@thapar.edu",
                    password="Password123!",
                ),
                request,
                session,
            )
        assert response.user.email == "devstudent_be23@thapar.edu"
        assert response.user.role == "student"
        assert response.user.program_code == "be"
        assert response.user.admission_year == 2023
    finally:
        engine.dispose()


def test_database_pool_is_small_and_checks_stale_connections():
    from app.db.session import engine

    assert engine.pool.size() == 2
    assert engine.pool._max_overflow == 3
    assert engine.pool._pre_ping is True
