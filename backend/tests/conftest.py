import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, delete

from app.core.security import auth_limiter, get_password_hash, guest_limiter, write_limiter
from app.db.session import engine
from app.main import app
from app.models.professor import Professor
from app.models.society import Society
from app.models.user import User

ADMIN_FIXTURE_EMAIL = "fixture.admin@thapar.edu"
ADMIN_FIXTURE_PASSWORD = "FixtureAdminPass123"
STUDENT_FIXTURE_EMAIL = "fstudent_be23@thapar.edu"
STUDENT_FIXTURE_PASSWORD = "FixtureStudentPass123"


@pytest.fixture(autouse=True)
def reset_auth_rate_limiter():
    """The login/register rate limiter is a module-level singleton keyed by
    client IP, so without a reset it accumulates across every test in the
    whole pytest run (they all share TestClient's fixed test IP) and starts
    429-ing real test traffic well before any test's own request count would
    reasonably trip it. Reset before each test; this only affects test
    isolation, not the production rate-limiting behavior itself."""
    auth_limiter.records.clear()
    guest_limiter.records.clear()
    write_limiter.records.clear()
    yield


def _delete_user(email: str) -> None:
    with Session(engine) as session:
        session.exec(delete(User).where(User.email == email))
        session.commit()


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def admin_headers(client):
    """Creates a dedicated admin user for the duration of a test and returns
    its auth header. Cleaned up afterward - never touches the real seeded
    admin account.
    """
    _delete_user(ADMIN_FIXTURE_EMAIL)  # a row left by an aborted run must not decide the role
    with Session(engine) as session:
        session.add(
            User(
                email=ADMIN_FIXTURE_EMAIL,
                full_name="Fixture Admin",
                hashed_password=get_password_hash(ADMIN_FIXTURE_PASSWORD),
                role="admin",
            )
        )
        session.commit()

    response = client.post(
        "/auth/login",
        json={"email": ADMIN_FIXTURE_EMAIL, "password": ADMIN_FIXTURE_PASSWORD},
    )
    token = response.json()["access_token"]

    yield {"Authorization": f"Bearer {token}"}

    with Session(engine) as session:
        session.exec(delete(User).where(User.email == ADMIN_FIXTURE_EMAIL))
        session.commit()


@pytest.fixture()
def student_headers(client):
    """Registers and logs in a plain (non-admin) student, returning its auth
    header. Used for endpoints that only require login."""
    _delete_user(STUDENT_FIXTURE_EMAIL)  # a stale row (old role/password) would make role checks flaky
    client.post(
        "/auth/register",
        json={
            "full_name": "Fixture Student",
            "email": STUDENT_FIXTURE_EMAIL,
            "password": STUDENT_FIXTURE_PASSWORD,
        },
    )
    response = client.post(
        "/auth/login",
        json={"email": STUDENT_FIXTURE_EMAIL, "password": STUDENT_FIXTURE_PASSWORD},
    )
    token = response.json()["access_token"]

    yield {"Authorization": f"Bearer {token}"}

    with Session(engine) as session:
        session.exec(delete(User).where(User.email == STUDENT_FIXTURE_EMAIL))
        session.commit()


@pytest.fixture()
def sample_professors():
    """Creates clearly-fake, @example.com professor rows for the duration of a
    test and deletes them afterwards. Never touches real professor data -
    this is test-only fixture data, not seed data for the dev database.
    """
    professors = [
        Professor(
            name="Test Professor Alpha",
            department="Computer Science",
            designation="Professor",
            official_email="alpha.test@example.com",
            subjects="Testing, Quality Assurance",
        ),
        Professor(
            name="Test Professor Beta",
            department="Mechanical",
            designation="Assistant Professor",
            official_email="beta.test@example.com",
            subjects="Thermodynamics",
        ),
    ]

    with Session(engine) as session:
        for professor in professors:
            session.add(professor)
        session.commit()
        for professor in professors:
            session.refresh(professor)

    yield professors

    with Session(engine) as session:
        session.exec(
            delete(Professor).where(
                Professor.official_email.in_([p.official_email for p in professors])
            )
        )
        session.commit()


@pytest.fixture()
def sample_societies():
    """Clearly-fake test societies, cleaned up after the test."""
    societies = [
        Society(
            name="Test Technical Society",
            category="Technical",
            description="A fixture society for testing.",
            email="test.technical@example.com",
        ),
        Society(
            name="Test Cultural Society",
            category="Cultural",
            description="Another fixture society for testing.",
            email="test.cultural@example.com",
        ),
    ]

    with Session(engine) as session:
        for society in societies:
            session.add(society)
        session.commit()
        for society in societies:
            session.refresh(society)

    yield societies

    with Session(engine) as session:
        session.exec(
            delete(Society).where(Society.name.in_([s.name for s in societies]))
        )
        session.commit()
