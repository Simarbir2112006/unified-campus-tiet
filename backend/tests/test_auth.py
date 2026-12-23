try:
    import pytest
    fixture = pytest.fixture
except ImportError:
    # Fallback decorator when pytest is not installed locally
    def fixture(*args, **kwargs):
        def decorator(f):
            return f
        return decorator
import time

from fastapi.testclient import TestClient
from sqlmodel import Session, SQLModel, create_engine
from sqlmodel.pool import StaticPool

from app.core.security import get_password_hash, is_valid_full_name
from app.db.session import get_session
from app.main import app
from app.models.professor import Professor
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
            "email": "fmember_be23@thapar.edu",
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
                "email": f"sneaky{attempted_role or 'blank'}@thapar.edu",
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
            "email": "pstudent_be23@thapar.edu",
            "password": "StudentPass123",
        },
    )

    response = client.post(
        "/auth/login",
        json={
            "email": "pstudent_be23@thapar.edu",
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




# Regression: the SQLi/XSS signature scan (e.g. `select\s+.*from`, `<[^>]*>`)
# is quadratic, and it used to run on auth fields of any length before any
# length check, so one large body could pin a backend worker for seconds.
ADVERSARIAL_INPUTS = {
    "select_then_spaces": "select" + " " * 50_000 + "x",
    "repeated_select": "select " * 8_000,
    "unclosed_angle_brackets": "<" * 50_000,
    "repeated_tag_openers": "<img" * 12_000,
    "spaces_then_digit": "a" + " " * 50_000 + "1",
}


@pytest.mark.parametrize("payload", ADVERSARIAL_INPUTS.values(), ids=ADVERSARIAL_INPUTS.keys())
def test_full_name_validator_is_fast_on_adversarial_input(payload):
    start = time.perf_counter()
    assert is_valid_full_name(payload) is False
    assert time.perf_counter() - start < 0.1


@pytest.mark.parametrize("field", ["full_name", "email", "password"])
def test_register_rejects_oversized_fields_quickly(client, field):
    body = {"full_name": "Test Student", "email": "len.check@thapar.edu", "password": "SafePass123"}
    body[field] = ADVERSARIAL_INPUTS["select_then_spaces"]
    start = time.perf_counter()
    res = client.post("/auth/register", json=body)
    assert res.status_code == 422
    assert time.perf_counter() - start < 1


@pytest.mark.parametrize("field", ["email", "password", "role"])
def test_login_rejects_oversized_fields_quickly(client, field):
    body = {"email": "len.check@thapar.edu", "password": "SafePass123", "role": "student"}
    body[field] = ADVERSARIAL_INPUTS["select_then_spaces"]
    start = time.perf_counter()
    res = client.post("/auth/login", json=body)
    assert res.status_code == 422
    assert time.perf_counter() - start < 1


NAME_CASES = [
    ("Simarbir Singh Sandhu", 201),
    ("Simarbir    Singh   Sandhu", 201),  # several spaces
    ("Sean O'Brien", 201),
    ("Sean O\u2019Brien", 201),  # curly apostrophe from phone keyboards
    ("A. B. Kumar-Singh", 201),
    ("José Ñandhu", 201),  # accented Latin
    ("Zoë Saldaña", 201),
    ("सिमरबीर सिंह", 201),  # Devanagari, vowel signs are combining marks
    ("ਸਿਮਰਬੀਰ ਸਿੰਘ ਸੰਧੂ", 201),  # Gurmukhi
    ("李小龍", 201),  # CJK
    ("Nguyễn Văn An", 201),
    ("A" * 70, 201),
    ("A" * 71, 422),
    ("A", 400),
    ("--", 400),  # no letter at all
    ("Agent 007", 400),
    ("सिमर १२", 400),  # Devanagari digits are still digits
    ("Simar_bir", 400),
    ("Simar@Sandhu", 400),
    ("Smile \U0001F600", 400),  # emoji
    ("Tab\tName", 400),
    ("<b>Bold</b>", 400),
]


@pytest.mark.parametrize(("full_name", "expected_status"), NAME_CASES)
def test_register_full_name_length_and_characters(client, full_name, expected_status):
    res = client.post(
        "/auth/register",
        json={"full_name": full_name, "email": "namecheck_be23@thapar.edu", "password": "SafePass123"},
    )
    assert res.status_code == expected_status, res.text
    if expected_status == 201:
        assert res.json()["user"]["full_name"] == full_name  # stored as typed, not HTML-escaped


def test_register_stores_names_in_nfc():
    decomposed = "Jose\u0301"  # "José" typed as e + combining acute
    res = client_post_register(decomposed, "nfc_be23@thapar.edu")
    assert res.json()["user"]["full_name"] == "Jos\u00e9"


UNICODE_ADVERSARIAL = {
    "long_devanagari": "सिमरबीर " * 10_000,
    "only_combining_marks": "\u093f" * 50_000,
    "letters_then_digit": "क" * 50_000 + "१",
    "mixed_scripts": "李a ਸ" * 12_000,
}


@pytest.mark.parametrize("payload", UNICODE_ADVERSARIAL.values(), ids=UNICODE_ADVERSARIAL.keys())
def test_full_name_validator_is_fast_on_long_unicode_input(payload):
    start = time.perf_counter()
    assert is_valid_full_name(payload) is False
    assert time.perf_counter() - start < 0.1


# --- signup email rules ---

FACULTY_MESSAGE = "Faculty accounts are created by an admin."


def client_post_register(full_name, email, password="SafePass123"):
    with TestClient(app) as test_client:
        return test_client.post("/auth/register", json={"full_name": full_name, "email": email, "password": password})


@pytest.mark.parametrize(
    ("email", "program_code", "admission_year"),
    [
        ("ssandhu_be23@thapar.edu", "be", 2023),
        ("SSandhu_BE23@THAPAR.EDU", "be", 2023),  # case-insensitive
        ("rkaur1_phd19@thapar.edu", "phd", 2019),
        ("simar@thapar.edu", None, None),  # other format: accepted, flagged for the admin
        ("plain.student.two@thapar.edu", None, None),
    ],
)
def test_register_accepts_student_and_unrecognised_formats(email, program_code, admission_year):
    res = client_post_register("Simarbir Sandhu", email)
    assert res.status_code == 201, res.text
    user = res.json()["user"]
    assert user["email"] == email.lower()
    assert (user["program_code"], user["admission_year"]) == (program_code, admission_year)


@pytest.mark.parametrize("email", ["neeraj.kumar@thapar.edu", "Ravneet.Kaur1@Thapar.edu", "a.b@thapar.edu"])
def test_register_rejects_faculty_format(email):
    res = client_post_register("Some Professor", email)
    assert (res.status_code, res.json()["detail"]) == (400, FACULTY_MESSAGE)


def test_register_rejects_exact_professor_email_without_revealing_it():
    with Session(test_engine) as session:
        session.add(Professor(name="Dr. Odd Format", department="CSE", designation="Professor",
                              official_email="msingh@thapar.edu"))
        session.add(Professor(name="Dr. Student Shaped", department="CSE", designation="Professor",
                              official_email="sbawa_phd18@thapar.edu"))
        session.commit()

    responses = [
        client_post_register("Someone", "MSingh@thapar.edu"),  # exact professor email, odd format
        client_post_register("Someone", "sbawa_phd18@thapar.edu"),  # professor with a student-shaped email
        client_post_register("Someone", "nobody.here@thapar.edu"),  # no professor record, faculty format
    ]
    # Same status and body whether or not a professor record exists.
    assert {(r.status_code, r.text) for r in responses} == {(400, f'{{"detail":"{FACULTY_MESSAGE}"}}')}


@pytest.mark.parametrize(
    "email",
    [
        "ssandhu_be23@thapar.edu.evil.com",
        "ssandhu_be23@thapar-edu.com",
        "ssandhu_be23@thapar.edu.in",
        "ssandhu_be23@sub.thapar.edu",
        "ssandhu_be23@thapar.ed",
        "ssandhu_be23 @thapar.edu",
        "\u017fsandhu_be23@thapar.edu",  # long s, matches [a-z] under IGNORECASE
        "ssandhu_b\u0435@thapar.edu",  # Cyrillic e
        "ssandhu_be23@th\u0430par.edu",  # Cyrillic a in the domain
        "ssandhu_be23\uff20thapar.edu",  # fullwidth @
        "ssandhu_be23@gmail.com",
    ],
)
def test_register_rejects_look_alike_addresses(email):
    res = client_post_register("Simarbir Sandhu", email)
    assert res.status_code in (400, 422), res.text
    assert res.json()["detail"] != FACULTY_MESSAGE


def test_email_format_and_year_of_study_rules():
    from datetime import date

    from app.core.email_rules import email_format, parse_student_email, year_of_study

    assert email_format("ssandhu_be23@thapar.edu") == "student"
    assert email_format("ravneet.kaur1@thapar.edu") == "faculty"
    assert email_format("meenu_rani@thapar.edu") == "unrecognised"
    assert parse_student_email("ssandhu_be23@thapar.edu") == ("be", 2023)
    assert parse_student_email("neeraj.kumar@thapar.edu") is None

    dec_2026, jun_2026, jul_2026 = date(2026, 12, 4), date(2026, 6, 30), date(2026, 7, 1)
    assert year_of_study("be", 2023, dec_2026) == 4
    assert year_of_study("be", 2023, jun_2026) == 3  # academic year 2025-26 still running
    assert year_of_study("be", 2026, jul_2026) == 1
    assert year_of_study("be", 2019, dec_2026) == 4  # capped at the program length
    assert year_of_study("be", 2027, dec_2026) is None  # batch has not started
    assert year_of_study("phd", 2019, dec_2026) is None  # program length unknown


@pytest.mark.parametrize(
    "payload",
    ["a" * 50_000 + "_be2@thapar.edu", "a." * 25_000 + "@thapar.edu", "a_" * 25_000, "a1" * 25_000 + "_be23@thapar.edu"],
)
def test_email_format_is_fast_on_adversarial_input(payload):
    from app.core.email_rules import email_format, parse_student_email

    start = time.perf_counter()
    email_format(payload)
    parse_student_email(payload)
    assert time.perf_counter() - start < 0.1


def test_password_may_contain_any_ordinary_symbol(client):
    """Regression: "#" and "--" were refused as an injection payload."""
    credentials = {"email": "psymbol_be23@thapar.edu", "password": "Str#ng--Pass;1"}
    assert client.post("/auth/register", json={"full_name": "Pass Symbol", **credentials}).status_code == 201
    assert client.post("/auth/login", json=credentials).status_code == 200
