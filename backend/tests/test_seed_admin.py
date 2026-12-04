import pytest
from sqlmodel import Session, SQLModel, create_engine, select

from app.models.user import User
from seed.seed_admin import SeedConfigError, seed_admin

TEST_EMAIL = "seed.admin@example.com"


@pytest.fixture
def admin_session():
    engine = create_engine("sqlite://")
    SQLModel.metadata.create_all(engine, tables=[User.__table__])
    with Session(engine) as session:
        yield session
    engine.dispose()


def test_seed_admin_creates_once_without_overwriting_existing_account(admin_session):
    session = admin_session
    result = seed_admin(session, email=TEST_EMAIL, password="FirstPass123", name="Seed Admin")
    assert result == "created"

    user = session.exec(select(User).where(User.email == TEST_EMAIL)).first()
    assert user is not None
    assert user.role == "admin"

    original_hash = user.hashed_password
    result = seed_admin(session, email=TEST_EMAIL, password="SecondPass456", name="Changed Name")
    assert result == "already exists; unchanged"

    session.refresh(user)
    assert user.role == "admin"
    assert user.full_name == "Seed Admin"
    assert user.hashed_password == original_hash


def test_seed_admin_does_not_promote_or_modify_existing_account(admin_session):
    session = admin_session
    user = User(
        email=TEST_EMAIL,
        full_name="Existing Student",
        hashed_password="existing-hash",
        role="student",
    )
    session.add(user)
    session.commit()

    result = seed_admin(session, email=TEST_EMAIL, password="NewPass789", name="Changed Name")
    assert result == "already exists; unchanged"
    session.refresh(user)
    assert user.role == "student"
    assert user.full_name == "Existing Student"
    assert user.hashed_password == "existing-hash"


def test_seed_admin_requires_email_and_password(admin_session):
    with pytest.raises(SeedConfigError):
        seed_admin(admin_session, email="", password="", name="Seed Admin")


def test_seed_admin_refuses_dev_defaults_in_production(monkeypatch, admin_session):
    from seed import seed_admin as seed_admin_module

    monkeypatch.setattr(seed_admin_module.settings, "environment", "production")

    with pytest.raises(SeedConfigError):
        seed_admin_module.seed_admin(
            admin_session,
            email="developer@thapar.edu",
            password="Developer@123",
            name="Developer Admin",
        )
