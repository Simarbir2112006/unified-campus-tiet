try:
    import pytest
    fixture = pytest.fixture
except ImportError:
    # Fallback decorator when pytest is not installed locally
    def fixture(*args, **kwargs):
        def decorator(f):
            return f
        return decorator
from fastapi.testclient import TestClient
from sqlmodel import Session, SQLModel, create_engine
from sqlmodel.pool import StaticPool

from app.core.security import get_password_hash
from app.db.session import get_session
from app.main import app
from app.models.user import User

# Use in-memory SQLite database for isolated test execution
test_engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)


def override_get_session():
    with Session(test_engine) as session:
        yield session


@fixture(autouse=True)
def setup_database():
    # Scoped to each test (not module import time) so the override never
    # leaks into other test files when the full suite runs together.
    SQLModel.metadata.create_all(test_engine)
    app.dependency_overrides[get_session] = override_get_session
    yield
    app.dependency_overrides.pop(get_session, None)
    SQLModel.metadata.drop_all(test_engine)


@fixture()
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_register_thapar_email_success(client):
    response = client.post(
        "/auth/register",
        json={
            "full_name": "Test Student",
            "email": "tstudent@thapar.edu",
            "password": "Password123!",
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == "tstudent@thapar.edu"
    assert data["user"]["full_name"] == "Test Student"
    assert data["user"]["role"] == "student"


def test_register_non_thapar_email_rejected(client):
    response = client.post(
        "/auth/register",
        json={
            "full_name": "Non Thapar User",
            "email": "user@gmail.com",
            "password": "Password123!",
        },
    )
    assert response.status_code == 400
    assert "@thapar.edu" in response.json()["detail"]


def test_register_duplicate_email_rejected(client):
    payload = {
        "full_name": "Student One",
        "email": "duplicate@thapar.edu",
        "password": "Password123!",
    }
    res1 = client.post("/auth/register", json=payload)
    assert res1.status_code == 201

    res2 = client.post("/auth/register", json=payload)
    assert res2.status_code == 400
    assert "already exists" in res2.json()["detail"]


def test_login_registered_user(client):
    # Register first
    client.post(
        "/auth/register",
        json={
            "full_name": "Login User",
            "email": "loginuser@thapar.edu",
            "password": "MySecretPassword123",
        },
    )

    # Login with correct password
    response = client.post(
        "/auth/login",
        json={
            "email": "loginuser@thapar.edu",
            "password": "MySecretPassword123",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["user"]["email"] == "loginuser@thapar.edu"


def test_login_wrong_password_rejected(client):
    client.post(
        "/auth/register",
        json={
            "full_name": "Login User",
            "email": "wrongpwd@thapar.edu",
            "password": "CorrectPassword123",
        },
    )

    response = client.post(
        "/auth/login",
        json={
            "email": "wrongpwd@thapar.edu",
            "password": "WrongPassword456",
        },
    )
    assert response.status_code == 401
    assert "Invalid email or password" in response.json()["detail"]


def test_login_non_thapar_email_rejected(client):
    response = client.post(
        "/auth/login",
        json={
            "email": "external@yahoo.com",
            "password": "SomePassword",
        },
    )
    assert response.status_code == 400
    assert "@thapar.edu" in response.json()["detail"]


def test_admin_can_login_through_either_portal(client):
    with Session(test_engine) as session:
        session.add(
            User(
                email="portal.admin@thapar.edu",
                full_name="Portal Admin",
                hashed_password=get_password_hash("AdminPortal123"),
                role="admin",
            )
        )
        session.commit()

    for role in ("student", "faculty"):
        response = client.post(
            "/auth/login",
            json={
                "email": "portal.admin@thapar.edu",
                "password": "AdminPortal123",
                "role": role,
            },
        )
        assert response.status_code == 200, f"admin login via {role} portal failed"
        assert response.json()["user"]["role"] == "admin"


def test_get_me_endpoint(client):
    # Register a user
    reg_res = client.post(
        "/auth/register",
        json={
            "full_name": "Profile User",
            "email": "profile@thapar.edu",
            "password": "SecurePassword123",
        },
    )
    token = reg_res.json()["access_token"]

    # Call /auth/me with Bearer token
    me_res = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "profile@thapar.edu"
    assert me_res.json()["full_name"] == "Profile User"

    # Call /auth/me without token
    unauth_res = client.get("/auth/me")
    assert unauth_res.status_code == 401


def test_sqli_payload_rejected(client):
    # SQLi in email
    res1 = client.post(
        "/auth/register",
        json={
            "full_name": "Test User",
            "email": "test@thapar.edu' OR 1=1 --",
            "password": "Password123!",
        },
    )
    assert res1.status_code == 400

    # SQLi in login
    res2 = client.post(
        "/auth/login",
        json={
            "email": "admin@thapar.edu' UNION SELECT * FROM users --",
            "password": "password",
        },
    )
    assert res2.status_code == 400


def test_xss_payload_rejected(client):
    # XSS script in name
    res1 = client.post(
        "/auth/register",
        json={
            "full_name": "<script>alert('XSS')</script>",
            "email": "victim@thapar.edu",
            "password": "Password123!",
        },
    )
    assert res1.status_code == 400

    # XSS image tag in email
    res2 = client.post(
        "/auth/register",
        json={
            "full_name": "Normal Name",
            "email": "<img src=x onerror=alert(1)>@thapar.edu",
            "password": "Password123!",
        },
    )
    assert res2.status_code == 400


def test_null_byte_injection_rejected(client):
    res = client.post(
        "/auth/register",
        json={
            "full_name": "NullByte\x00User",
            "email": "null@thapar.edu",
            "password": "Password123!",
        },
    )
    assert res.status_code == 400


def test_registration_always_creates_a_student(client):
    """Self-registration must always create a student account - faculty/admin
    can only be granted by an admin afterward. The client-sent role is
    ignored, not merely validated."""
    reg_res = client.post(
        "/auth/register",
        json={
            "full_name": "Dr. Faculty Member",
            "email": "faculty.member@thapar.edu",
            "password": "FacultyPassword123",
            "role": "faculty",
        },
    )
    assert reg_res.status_code == 201
    assert reg_res.json()["user"]["role"] == "student"


def test_register_ignores_any_client_supplied_role(client):
    """Even trying to self-register as admin/developer just creates a
    student - no error, no elevation, the field is simply ignored."""
    for attempted_role in ("admin", "developer", "superuser", ""):
        res = client.post(
            "/auth/register",
            json={
                "full_name": "Sneaky User",
                "email": f"sneaky.{attempted_role or 'blank'}@thapar.edu",
                "password": "Password123!",
                "role": attempted_role,
            },
        )
        assert res.status_code == 201
        assert res.json()["user"]["role"] == "student"


def test_student_cannot_login_via_faculty_portal(client):
    client.post(
        "/auth/register",
        json={
            "full_name": "Plain Student",
            "email": "plain.student@thapar.edu",
            "password": "StudentPass123",
        },
    )

    response = client.post(
        "/auth/login",
        json={
            "email": "plain.student@thapar.edu",
            "password": "StudentPass123",
            "role": "faculty",
        },
    )
    assert response.status_code == 403


def test_login_role_field_cannot_be_used_to_claim_admin(client):
    """The login portal field only accepts student/faculty - it can never be
    used to claim admin, regardless of the account's real role."""
    client.post(
        "/auth/register",
        json={
            "full_name": "Plain Student Two",
            "email": "plain.student.two@thapar.edu",
            "password": "StudentPass123",
        },
    )

    response = client.post(
        "/auth/login",
        json={
            "email": "plain.student.two@thapar.edu",
            "password": "StudentPass123",
            "role": "admin",
        },
    )
    assert response.status_code == 400


def test_register_password_shorter_than_eight_rejected(client):
    res = client.post(
        "/auth/register",
        json={
            "full_name": "Short Password User",
            "email": "shortpwd@thapar.edu",
            "password": "Pass1!",  # 6 chars - used to be the old minimum
        },
    )
    assert res.status_code == 400
    assert "8 characters" in res.json()["detail"]


def test_register_password_exactly_eight_accepted(client):
    res = client.post(
        "/auth/register",
        json={
            "full_name": "Exact Password User",
            "email": "exactpwd@thapar.edu",
            "password": "Pass123!",  # exactly 8 chars
        },
    )
    assert res.status_code == 201


