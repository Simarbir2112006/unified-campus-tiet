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

from app.core.config import get_settings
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


app.dependency_overrides[get_session] = override_get_session


@fixture(autouse=True)
def setup_database():
    SQLModel.metadata.create_all(test_engine)
    yield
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
    assert data["user"]["is_developer"] is False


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


def test_developer_login_credentials(client):
    settings = get_settings()
    response = client.post(
        "/auth/login",
        json={
            "email": settings.developer_email,
            "password": settings.developer_password,
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["user"]["email"] == settings.developer_email.lower()
    assert data["user"]["is_developer"] is True
    assert data["user"]["role"] == "developer"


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


def test_faculty_registration_and_role_login_separation(client):
    # Register as faculty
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
    assert reg_res.json()["user"]["role"] == "faculty"

    # Logging in through Faculty Login succeeds
    ok_res = client.post(
        "/auth/login",
        json={
            "email": "faculty.member@thapar.edu",
            "password": "FacultyPassword123",
            "role": "faculty",
        },
    )
    assert ok_res.status_code == 200
    assert ok_res.json()["user"]["role"] == "faculty"

    # Logging in through Student Login is rejected with 403
    wrong_portal = client.post(
        "/auth/login",
        json={
            "email": "faculty.member@thapar.edu",
            "password": "FacultyPassword123",
            "role": "student",
        },
    )
    assert wrong_portal.status_code == 403


def test_register_disallows_arbitrary_role(client):
    res = client.post(
        "/auth/register",
        json={
            "full_name": "Sneaky User",
            "email": "sneaky@thapar.edu",
            "password": "Password123!",
            "role": "developer",
        },
    )
    assert res.status_code == 400


