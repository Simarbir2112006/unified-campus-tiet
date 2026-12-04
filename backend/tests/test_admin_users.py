import pytest
from sqlmodel import Session, delete

from app.core.security import get_password_hash
from app.db.session import engine
from app.models.professor import Professor
from app.models.user import User

EMAILS = {
    "matching": "adminlistprof@thapar.edu",  # same address as the professor record below
    "student": "alist_be23@thapar.edu",
    "odd": "adminlist-odd@thapar.edu",
}


@pytest.fixture()
def listed_users():
    with Session(engine) as session:
        professor = Professor(name="Dr. Admin List", department="Mathematics", designation="Professor",
                              official_email="AdminListProf@thapar.edu")
        session.add(professor)
        for key, email in EMAILS.items():
            session.add(User(email=email, full_name=f"List {key}", hashed_password=get_password_hash("x" * 10),
                             program_code="be" if key == "student" else None,
                             admission_year=2023 if key == "student" else None))
        session.commit()
        professor_id = professor.id

    yield professor_id

    with Session(engine) as session:
        session.exec(delete(Professor).where(Professor.id == professor_id))
        session.exec(delete(User).where(User.email.in_(EMAILS.values())))
        session.commit()


def _by_email(client, headers):
    res = client.get("/admin/users", params={"search": "list"}, headers=headers)
    assert res.status_code == 200
    return {u["email"]: u for u in res.json()}


def test_admin_user_list_flags_formats_and_suggests_without_linking(client, admin_headers, listed_users):
    users = _by_email(client, admin_headers)

    assert users[EMAILS["odd"]]["email_format"] == "unrecognised"
    assert users[EMAILS["student"]]["email_format"] == "student"
    assert users[EMAILS["student"]]["year_of_study"] is not None

    matching = users[EMAILS["matching"]]
    assert matching["email_format"] == "professor"
    assert matching["suggested_professor_id"] == listed_users
    assert matching["linked_professor_id"] is None  # suggested only, never auto-linked
    assert matching["role"] == "student"


def test_suggestion_becomes_the_link_after_the_admin_links(client, admin_headers, listed_users):
    user_id = _by_email(client, admin_headers)[EMAILS["matching"]]["id"]
    res = client.post(f"/professors/{listed_users}/link-user", json={"user_id": user_id}, headers=admin_headers)
    assert res.status_code == 200

    after = _by_email(client, admin_headers)[EMAILS["matching"]]
    assert (after["linked_professor_id"], after["suggested_professor_id"], after["role"]) == (listed_users, None, "faculty")


def test_admin_user_list_is_admin_only(client, student_headers):
    assert client.get("/admin/users", headers=student_headers).status_code == 403
