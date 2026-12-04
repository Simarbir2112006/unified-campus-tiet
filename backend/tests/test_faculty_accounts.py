"""Admin-created faculty accounts and admin-issued set-password links."""

import logging
from datetime import datetime, timedelta, timezone

import pytest
from sqlmodel import Session, select

from app.db.session import engine
from app.models.account import AccountEvent, PasswordSetToken
from app.models.professor import Professor
from app.models.user import User
from tests.test_booking import _book, _next_weekday_at, _teardown_professor

FACULTY_EMAIL = "created.faculty@thapar.edu"
NEW_PASSWORD = "ChosenByFaculty1"


@pytest.fixture()
def professor():
    with Session(engine) as session:
        prof = Professor(name="Dr. Created Faculty", department="Testing", designation="Professor",
                         official_email=FACULTY_EMAIL)
        session.add(prof)
        session.commit()
        professor_id = prof.id
    yield professor_id
    _teardown_professor(professor_id, FACULTY_EMAIL)


def _create(client, headers, professor_id, email=FACULTY_EMAIL):
    return client.post("/admin/users/faculty", json={"professor_id": professor_id, "email": email}, headers=headers)


def _token(res):
    path = res.json()["set_password_path"]
    assert path.startswith("/set-password#")
    return path.split("#", 1)[1]


def _set(client, token, password=NEW_PASSWORD):
    return client.post("/auth/set-password", json={"token": token, "password": password})


def test_admin_creates_linked_faculty_account(client, admin_headers, professor, caplog):
    with caplog.at_level(logging.INFO):
        res = _create(client, admin_headers, professor)
    assert res.status_code == 201
    token = _token(res)
    assert token not in caplog.text  # the email stub logs no body

    with Session(engine) as session:
        user = session.exec(select(User).where(User.email == FACULTY_EMAIL)).one()
        assert (user.role, session.get(Professor, professor).linked_user_id) == ("faculty", user.id)
        stored = session.exec(select(PasswordSetToken).where(PasswordSetToken.user_id == user.id)).one()
        assert stored.token_hash != token and len(stored.token_hash) == 64
        assert timedelta(hours=71) < stored.expires_at - datetime.now(timezone.utc) <= timedelta(hours=72)
        event = session.exec(select(AccountEvent).where(AccountEvent.target_user_id == user.id)).one()
        assert event.action == "faculty_account_created" and event.actor_user_id is not None

    # No usable password until the link is redeemed.
    assert client.post("/auth/login", json={"email": FACULTY_EMAIL, "password": "x" * 12}).status_code == 401
    signed_in = _set(client, token)
    assert signed_in.status_code == 200
    assert signed_in.json()["user"]["role"] == "faculty"
    me = client.get("/professors/me", headers={"Authorization": f"Bearer {signed_in.json()['access_token']}"})
    assert me.json()["id"] == professor
    assert client.post("/auth/login", json={"email": FACULTY_EMAIL, "password": NEW_PASSWORD}).status_code == 200


def test_link_is_single_use(client, admin_headers, professor):
    token = _token(_create(client, admin_headers, professor))
    assert _set(client, token).status_code == 200
    reused = _set(client, token, "AnotherPass123")
    assert reused.status_code == 400
    assert client.post("/auth/login", json={"email": FACULTY_EMAIL, "password": "AnotherPass123"}).status_code == 401


def test_wrong_and_expired_tokens_get_the_same_answer(client, admin_headers, professor):
    token = _token(_create(client, admin_headers, professor))
    wrong = _set(client, token[:-2] + "xx")

    with Session(engine) as session:
        row = session.exec(select(PasswordSetToken).join(User, User.id == PasswordSetToken.user_id).where(User.email == FACULTY_EMAIL)).one()
        row.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
        session.add(row)
        session.commit()
    expired = _set(client, token)

    assert wrong.status_code == expired.status_code == 400
    assert wrong.json() == expired.json()


def test_weak_password_does_not_use_up_the_link(client, admin_headers, professor):
    token = _token(_create(client, admin_headers, professor))
    assert _set(client, token, "short").status_code == 400
    assert _set(client, token).status_code == 200


def test_non_admin_cannot_create_or_reset(client, student_headers, professor):
    assert _create(client, student_headers, professor).status_code == 403
    me = client.get("/auth/me", headers=student_headers).json()
    assert client.post(f"/admin/users/{me['id']}/reset-password", headers=student_headers).status_code == 403


@pytest.mark.parametrize("email", ["vikram.chopra@thapar,edu", "amit.kumar2@ thapar.edu", "someone@gmail.com", ""])
def test_missing_or_malformed_email_must_be_replaced(client, admin_headers, professor, email):
    assert _create(client, admin_headers, professor, email).status_code == 400


def test_bypasses_self_signup_rules_but_not_duplicates(client, admin_headers, professor):
    # firstname.lastname is refused at self-signup, accepted here.
    assert _create(client, admin_headers, professor).status_code == 201
    again = _create(client, admin_headers, professor)
    assert again.status_code == 400  # professor already linked


def test_reset_replaces_older_links_and_keeps_password_until_used(client, admin_headers, student_headers):
    me = client.get("/auth/me", headers=student_headers).json()
    first = _token(client.post(f"/admin/users/{me['id']}/reset-password", headers=admin_headers))
    second = _token(client.post(f"/admin/users/{me['id']}/reset-password", headers=admin_headers))

    assert client.post("/auth/login", json={"email": me["email"], "password": "FixtureStudentPass123"}).status_code == 200
    assert _set(client, first).status_code == 400  # superseded
    assert _set(client, second, "ResetStudentPass1").status_code == 200
    assert client.post("/auth/login", json={"email": me["email"], "password": "ResetStudentPass1"}).status_code == 200


def test_admin_endpoints_are_rate_limited(client, admin_headers, student_headers):
    me = client.get("/auth/me", headers=student_headers).json()
    codes = [client.post(f"/admin/users/{me['id']}/reset-password", headers=admin_headers).status_code for _ in range(11)]
    assert codes[:10] == [200] * 10 and codes[10] == 429


def test_created_faculty_can_run_the_booking_availability_flow(client, admin_headers, student_headers, professor):
    token = _token(_create(client, admin_headers, professor))
    faculty = {"Authorization": f"Bearer {_set(client, token).json()['access_token']}"}

    slot = _next_weekday_at(1, 10)
    window = {"weekday": 1, "start_time": "10:00:00", "end_time": "11:00:00", "slot_minutes": 15}
    assert client.post(f"/professors/{professor}/availability/windows", json=window, headers=faculty).status_code == 200

    booked = _book(client, student_headers, professor, slot)
    assert booked.status_code == 201
    requests = client.get("/bookings/requests", headers=faculty).json()
    assert booked.json()["id"] in [r["id"] for r in requests]
    assert client.post(f"/bookings/{booked.json()['id']}/confirm", headers=faculty).status_code == 200
