import pytest
from sqlmodel import Session, delete, select

from app.db.session import engine
from app.models.user import User
from seed.seed_admin import SeedConfigError, seed_admin

TEST_EMAIL = "seed.admin@example.com"


@pytest.fixture(autouse=True)
def cleanup_seeded_admin():
    yield

    with Session(engine) as session:
        session.exec(delete(User).where(User.email == TEST_EMAIL))
        session.commit()


def test_seed_admin_creates_then_updates():
    with Session(engine) as session:
        result = seed_admin(session, email=TEST_EMAIL, password="FirstPass123", name="Seed Admin")
        assert result == "created"

        user = session.exec(select(User).where(User.email == TEST_EMAIL)).first()
        assert user is not None
        assert user.role == "admin"

        result = seed_admin(session, email=TEST_EMAIL, password="SecondPass456", name="Seed Admin")
        assert result == "updated"

        session.refresh(user)
        assert user.role == "admin"


def test_seed_admin_requires_email_and_password():
    with Session(engine) as session:
        with pytest.raises(SeedConfigError):
            seed_admin(session, email="", password="", name="Seed Admin")


def test_seed_admin_refuses_dev_defaults_in_production(monkeypatch):
    from seed import seed_admin as seed_admin_module

    monkeypatch.setattr(seed_admin_module.settings, "environment", "production")

    with Session(engine) as session:
        with pytest.raises(SeedConfigError):
            seed_admin_module.seed_admin(
                session,
                email="developer@thapar.edu",
                password="Developer@123",
                name="Developer Admin",
            )
