import threading
from datetime import datetime, timedelta, timezone

import pytest
from sqlmodel import Session, delete, select

from app.db.session import engine
from app.models.booking import (
    Appointment,
    AppointmentEvent,
    AppointmentProposal,
    AvailabilityBlackout,
    AvailabilityWindow,
    Notification,
)
from app.models.professor import Professor
from app.services.booking import CAMPUS_TZ
from app.models.user import User


FIXTURE_STUDENT_EMAILS = ["fstudent_be23@thapar.edu", "sstudent_be24@thapar.edu"]


@pytest.fixture(autouse=True)
def _clean_slate_for_booking_fixtures():
    """Guarantees fixture.student/second.student start each test with no
    leftover active threads, regardless of whether an earlier test's own
    cleanup ran into a fixture-teardown-ordering FK issue - otherwise a
    stale thread from one test can silently trip thread-limit checks in a
    later, unrelated test."""
    with Session(engine) as session:
        user_ids = session.exec(select(User.id).where(User.email.in_(FIXTURE_STUDENT_EMAILS))).all()
        if user_ids:
            appt_ids = select(Appointment.id).where(Appointment.student_user_id.in_(user_ids))
            session.exec(delete(Notification).where(Notification.appointment_id.in_(appt_ids)))
            session.exec(delete(AppointmentEvent).where(AppointmentEvent.appointment_id.in_(appt_ids)))
            session.exec(delete(AppointmentProposal).where(AppointmentProposal.appointment_id.in_(appt_ids)))
            session.exec(delete(Appointment).where(Appointment.student_user_id.in_(user_ids)))
            session.commit()
    yield


def _next_weekday_at(weekday: int, hour: int, minute: int = 0, days_ahead_min=1) -> datetime:
    """Returns the next IST (campus wall-clock) datetime matching the given
    weekday/time, at least `days_ahead_min` days from now."""
    now = datetime.now(CAMPUS_TZ)
    candidate = now.replace(hour=hour, minute=minute, second=0, microsecond=0) + timedelta(
        days=days_ahead_min
    )
    while candidate.weekday() != weekday or candidate <= now:
        candidate += timedelta(days=1)
    return candidate


def _make_bookable_professor(client, admin_headers, name_suffix: str):
    create_res = client.post(
        "/professors",
        json={
            "name": f"Booking Test Professor {name_suffix}",
            "department": "Testing",
            "designation": "Professor",
            "official_email": f"booking.test.prof.{name_suffix}@example.com",
        },
        headers=admin_headers,
    )
    professor_id = create_res.json()["id"]

    faculty_email = f"booking.test.faculty.{name_suffix}@thapar.edu"
    client.post(
        "/auth/register",
        json={"full_name": "Booking Test Faculty", "email": faculty_email, "password": "FacultyPass123"},
    )
    login_res = client.post("/auth/login", json={"email": faculty_email, "password": "FacultyPass123"})
    faculty_user_id = login_res.json()["user"]["id"]
    faculty_token = login_res.json()["access_token"]

    client.post(
        f"/professors/{professor_id}/link-user",
        json={"user_id": faculty_user_id},
        headers=admin_headers,
    )

    monday_slot = _next_weekday_at(0, 10)
    with Session(engine) as session:
        session.add(
            AvailabilityWindow(
                professor_id=professor_id,
                weekday=0,
                start_time=monday_slot.time(),
                end_time=(monday_slot + timedelta(minutes=90)).time(),
                slot_minutes=15,
            )
        )
        session.commit()

    return {
        "professor_id": professor_id,
        "faculty_email": faculty_email,
        "faculty_headers": {"Authorization": f"Bearer {faculty_token}"},
        "slot": monday_slot,
    }


def _teardown_professor(professor_id: int, faculty_email: str):
    with Session(engine) as session:
        session.exec(delete(Notification).where(Notification.appointment_id.in_(
            select(Appointment.id).where(Appointment.professor_id == professor_id)
        )))
        session.exec(delete(AppointmentEvent).where(AppointmentEvent.appointment_id.in_(
            select(Appointment.id).where(Appointment.professor_id == professor_id)
        )))
        session.exec(delete(AppointmentProposal).where(AppointmentProposal.appointment_id.in_(
            select(Appointment.id).where(Appointment.professor_id == professor_id)
        )))
        session.exec(delete(Appointment).where(Appointment.professor_id == professor_id))
        session.exec(delete(AvailabilityWindow).where(AvailabilityWindow.professor_id == professor_id))
        session.exec(delete(AvailabilityBlackout).where(AvailabilityBlackout.professor_id == professor_id))
        session.exec(delete(Professor).where(Professor.id == professor_id))
        session.exec(delete(User).where(User.email == faculty_email))
        session.commit()


@pytest.fixture()
def bookable_professor(client, admin_headers):
    info = _make_bookable_professor(client, admin_headers, "main")
    yield info
    _teardown_professor(info["professor_id"], info["faculty_email"])


@pytest.fixture()
def second_student_headers(client):
    client.post(
        "/auth/register",
        json={"full_name": "Second Student", "email": "sstudent_be24@thapar.edu", "password": "StudentPass123"},
    )
    login_res = client.post(
        "/auth/login", json={"email": "sstudent_be24@thapar.edu", "password": "StudentPass123"}
    )
    token = login_res.json()["access_token"]
    yield {"Authorization": f"Bearer {token}"}
    with Session(engine) as session:
        session.exec(delete(User).where(User.email == "sstudent_be24@thapar.edu"))
        session.commit()


def _book(client, headers, professor_id, slot, purpose="Discuss project"):
    return client.post(
        "/bookings",
        json={"professor_id": professor_id, "start_at": slot.isoformat(), "purpose": purpose},
        headers=headers,
    )


# --- basic legal transitions ---


def test_request_then_confirm(client, student_headers, bookable_professor):
    res = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    assert res.status_code == 201
    assert res.json()["status"] == "pending"
    aid = res.json()["id"]

    confirm = client.post(f"/bookings/{aid}/confirm", json={}, headers=bookable_professor["faculty_headers"])
    assert confirm.status_code == 200
    assert confirm.json()["status"] == "confirmed"


def test_request_then_decline(client, student_headers, bookable_professor):
    res = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    aid = res.json()["id"]

    decline = client.post(
        f"/bookings/{aid}/decline", json={"note": "Not available"}, headers=bookable_professor["faculty_headers"]
    )
    assert decline.status_code == 200
    assert decline.json()["status"] == "declined"


def test_student_can_withdraw_pending(client, student_headers, bookable_professor):
    res = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    aid = res.json()["id"]

    withdraw = client.post(f"/bookings/{aid}/withdraw", json={}, headers=student_headers)
    assert withdraw.status_code == 200
    assert withdraw.json()["status"] == "cancelled"


def test_propose_then_accept_proposal(client, student_headers, bookable_professor):
    res = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    aid = res.json()["id"]
    alt_slot = bookable_professor["slot"] + timedelta(minutes=15)

    propose = client.post(
        f"/bookings/{aid}/propose",
        json={"slots": [alt_slot.isoformat()], "note": "how about this instead"},
        headers=bookable_professor["faculty_headers"],
    )
    assert propose.status_code == 200
    assert propose.json()["status"] == "reschedule_proposed"

    accept = client.post(
        f"/bookings/{aid}/accept-proposal", json={"start_at": alt_slot.isoformat()}, headers=student_headers
    )
    assert accept.status_code == 200
    assert accept.json()["status"] == "confirmed"
    assert datetime.fromisoformat(accept.json()["start_at"]) == alt_slot


def test_propose_then_request_other_day_then_confirm(client, student_headers, bookable_professor):
    res = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    aid = res.json()["id"]
    alt_slot = bookable_professor["slot"] + timedelta(minutes=15)
    other_day_slot = bookable_professor["slot"] + timedelta(minutes=30)

    client.post(
        f"/bookings/{aid}/propose", json={"slots": [alt_slot.isoformat()]}, headers=bookable_professor["faculty_headers"]
    )

    other_day = client.post(
        f"/bookings/{aid}/request-other-day", json={"start_at": other_day_slot.isoformat()}, headers=student_headers
    )
    assert other_day.status_code == 200
    assert other_day.json()["status"] == "pending"
    assert other_day.json()["round"] == 2

    confirm = client.post(f"/bookings/{aid}/confirm", json={}, headers=bookable_professor["faculty_headers"])
    assert confirm.status_code == 200
    assert confirm.json()["status"] == "confirmed"


def test_confirmed_can_be_cancelled_by_either_party(client, student_headers, bookable_professor):
    # Use a far-future slot so the 2h cancellation cutoff doesn't trip.
    res = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    aid = res.json()["id"]
    client.post(f"/bookings/{aid}/confirm", json={}, headers=bookable_professor["faculty_headers"])

    cancel = client.post(f"/bookings/{aid}/cancel", json={"note": "Can't make it"}, headers=student_headers)
    assert cancel.status_code == 200
    assert cancel.json()["status"] == "cancelled"


def test_no_show_can_be_marked_within_window(client, student_headers, bookable_professor):
    res = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    aid = res.json()["id"]
    client.post(f"/bookings/{aid}/confirm", json={}, headers=bookable_professor["faculty_headers"])

    # Force it into COMPLETED the way the sweep would, without waiting for real time to pass.
    with Session(engine) as session:
        appt = session.get(Appointment, aid)
        appt.end_at = datetime.now(timezone.utc) - timedelta(hours=1)
        session.add(appt)
        session.commit()

    no_show = client.post(f"/bookings/{aid}/mark-no-show", headers=bookable_professor["faculty_headers"])
    assert no_show.status_code == 409  # still CONFIRMED in the DB - sweep hasn't run

    from app.services.booking import sweep_completions

    with Session(engine) as session:
        sweep_completions(session)

    no_show2 = client.post(f"/bookings/{aid}/mark-no-show", headers=bookable_professor["faculty_headers"])
    assert no_show2.status_code == 200
    assert no_show2.json()["status"] == "no_show"


# --- illegal transitions (409) ---


def test_student_cannot_confirm_or_decline_or_propose(client, student_headers, bookable_professor):
    res = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    aid = res.json()["id"]
    assert client.post(f"/bookings/{aid}/confirm", json={}, headers=student_headers).status_code == 409
    assert client.post(f"/bookings/{aid}/decline", json={}, headers=student_headers).status_code == 409
    assert client.post(
        f"/bookings/{aid}/propose", json={"slots": [bookable_professor["slot"].isoformat()]}, headers=student_headers
    ).status_code == 409


def test_faculty_cannot_withdraw_or_accept_proposal(client, student_headers, bookable_professor):
    res = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    aid = res.json()["id"]
    faculty_headers = bookable_professor["faculty_headers"]
    assert client.post(f"/bookings/{aid}/withdraw", json={}, headers=faculty_headers).status_code == 409
    assert client.post(
        f"/bookings/{aid}/accept-proposal", json={"start_at": bookable_professor["slot"].isoformat()}, headers=faculty_headers
    ).status_code == 409


def test_cannot_confirm_already_confirmed(client, student_headers, bookable_professor):
    res = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    aid = res.json()["id"]
    faculty_headers = bookable_professor["faculty_headers"]
    client.post(f"/bookings/{aid}/confirm", json={}, headers=faculty_headers)
    assert client.post(f"/bookings/{aid}/confirm", json={}, headers=faculty_headers).status_code == 409


def test_cannot_cancel_a_pending_appointment(client, student_headers, bookable_professor):
    res = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    aid = res.json()["id"]
    assert client.post(f"/bookings/{aid}/cancel", json={}, headers=student_headers).status_code == 409


def test_cannot_accept_proposal_without_an_active_proposal(client, student_headers, bookable_professor):
    res = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    aid = res.json()["id"]
    assert client.post(
        f"/bookings/{aid}/accept-proposal", json={"start_at": bookable_professor["slot"].isoformat()}, headers=student_headers
    ).status_code == 409


def test_cannot_request_other_day_without_a_proposal(client, student_headers, bookable_professor):
    res = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    aid = res.json()["id"]
    other_day = bookable_professor["slot"] + timedelta(minutes=15)
    assert client.post(
        f"/bookings/{aid}/request-other-day", json={"start_at": other_day.isoformat()}, headers=student_headers
    ).status_code == 409


# --- double submit / thread limits ---


def test_double_submit_blocked_by_one_active_thread_per_pair(client, student_headers, bookable_professor):
    first = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    assert first.status_code == 201

    second = _book(
        client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"] + timedelta(minutes=15)
    )
    assert second.status_code == 400
    assert "already have an active request" in second.json()["detail"]


def test_max_active_threads_per_student(client, student_headers, admin_headers):
    professors = [_make_bookable_professor(client, admin_headers, f"limit{i}") for i in range(4)]
    try:
        for i, prof in enumerate(professors[:3]):
            res = _book(client, student_headers, prof["professor_id"], prof["slot"])
            assert res.status_code == 201, f"thread {i} should succeed"

        fourth = _book(client, student_headers, professors[3]["professor_id"], professors[3]["slot"])
        assert fourth.status_code == 400
        assert "already have 3 active" in fourth.json()["detail"]
    finally:
        for prof in professors:
            _teardown_professor(prof["professor_id"], prof["faculty_email"])


# --- round limit ---


def test_round_limit_enforced(client, student_headers, bookable_professor):
    res = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    aid = res.json()["id"]
    faculty_headers = bookable_professor["faculty_headers"]
    base = bookable_professor["slot"]

    # round 1 -> propose -> round 2
    client.post(f"/bookings/{aid}/propose", json={"slots": [(base + timedelta(minutes=15)).isoformat()]}, headers=faculty_headers)
    r2 = client.post(
        f"/bookings/{aid}/request-other-day", json={"start_at": (base + timedelta(minutes=30)).isoformat()}, headers=student_headers
    )
    assert r2.json()["round"] == 2

    # round 2 -> propose -> round 3
    client.post(f"/bookings/{aid}/propose", json={"slots": [(base + timedelta(minutes=45)).isoformat()]}, headers=faculty_headers)
    r3 = client.post(
        f"/bookings/{aid}/request-other-day", json={"start_at": (base + timedelta(minutes=60)).isoformat()}, headers=student_headers
    )
    assert r3.json()["round"] == 3

    # round 3 -> propose -> request another day should now be blocked (max 3 rounds)
    client.post(f"/bookings/{aid}/propose", json={"slots": [(base + timedelta(minutes=75)).isoformat()]}, headers=faculty_headers)
    r4 = client.post(
        f"/bookings/{aid}/request-other-day", json={"start_at": (base + timedelta(minutes=0)).isoformat()}, headers=student_headers
    )
    assert r4.status_code == 400
    assert "maximum" in r4.json()["detail"]


# --- proposal slot holds ---


def test_proposed_slot_is_held_from_other_students(client, student_headers, second_student_headers, bookable_professor):
    res = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    aid = res.json()["id"]
    alt_slot = bookable_professor["slot"] + timedelta(minutes=15)

    client.post(
        f"/bookings/{aid}/propose", json={"slots": [alt_slot.isoformat()]}, headers=bookable_professor["faculty_headers"]
    )

    available = client.get(
        f"/professors/{bookable_professor['professor_id']}/available-slots", headers=second_student_headers
    ).json()
    assert alt_slot.isoformat().replace("+00:00", "Z") not in available


# --- expiry ---


def test_pending_expires_after_72_hours(client, student_headers, bookable_professor):
    res = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    aid = res.json()["id"]

    with Session(engine) as session:
        appt = session.get(Appointment, aid)
        appt.round_started_at = datetime.now(timezone.utc) - timedelta(hours=73)
        session.add(appt)
        session.commit()

    detail = client.get(f"/bookings/{aid}", headers=student_headers)
    assert detail.json()["status"] == "expired"


def test_reschedule_proposed_expires_after_48_hours(client, student_headers, bookable_professor):
    res = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    aid = res.json()["id"]
    alt_slot = bookable_professor["slot"] + timedelta(minutes=15)
    client.post(
        f"/bookings/{aid}/propose", json={"slots": [alt_slot.isoformat()]}, headers=bookable_professor["faculty_headers"]
    )

    with Session(engine) as session:
        appt = session.get(Appointment, aid)
        appt.round_started_at = datetime.now(timezone.utc) - timedelta(hours=49)
        session.add(appt)
        session.commit()

    detail = client.get(f"/bookings/{aid}", headers=student_headers)
    assert detail.json()["status"] == "expired"


# --- validation ---


def test_purpose_required_and_length_capped(client, student_headers, bookable_professor):
    empty = client.post(
        "/bookings",
        json={"professor_id": bookable_professor["professor_id"], "start_at": bookable_professor["slot"].isoformat(), "purpose": "   "},
        headers=student_headers,
    )
    assert empty.status_code == 400

    too_long = client.post(
        "/bookings",
        json={
            "professor_id": bookable_professor["professor_id"],
            "start_at": bookable_professor["slot"].isoformat(),
            "purpose": "x" * 281,
        },
        headers=student_headers,
    )
    assert too_long.status_code == 400


def test_not_bookable_professor_rejected(client, student_headers, admin_headers):
    create_res = client.post(
        "/professors",
        json={"name": "No Availability Prof", "department": "Testing", "designation": "Professor"},
        headers=admin_headers,
    )
    professor_id = create_res.json()["id"]
    try:
        bookable = client.get(f"/professors/{professor_id}/bookable", headers=student_headers)
        assert bookable.json()["bookable"] is False

        res = client.post(
            "/bookings",
            json={"professor_id": professor_id, "start_at": _next_weekday_at(0, 10).isoformat(), "purpose": "Hi"},
            headers=student_headers,
        )
        assert res.status_code == 400
    finally:
        with Session(engine) as session:
            session.exec(delete(Professor).where(Professor.id == professor_id))
            session.commit()


# --- privacy ---


def test_thread_detail_only_visible_to_parties_and_admin(
    client, student_headers, second_student_headers, bookable_professor, admin_headers
):
    res = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    aid = res.json()["id"]

    assert client.get(f"/bookings/{aid}", headers=student_headers).status_code == 200
    assert client.get(f"/bookings/{aid}", headers=bookable_professor["faculty_headers"]).status_code == 200
    assert client.get(f"/bookings/{aid}", headers=admin_headers).status_code == 200
    assert client.get(f"/bookings/{aid}", headers=second_student_headers).status_code == 403


def test_student_cannot_see_or_cancel_another_students_appointment(
    client, student_headers, second_student_headers, bookable_professor
):
    res = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    aid = res.json()["id"]
    client.post(f"/bookings/{aid}/confirm", json={}, headers=bookable_professor["faculty_headers"])

    mine = client.get("/bookings/mine", headers=second_student_headers).json()
    assert all(a["id"] != aid for a in mine)

    cancel = client.post(f"/bookings/{aid}/cancel", json={}, headers=second_student_headers)
    assert cancel.status_code == 409


def test_faculty_sees_only_their_own_requests(client, student_headers, bookable_professor, admin_headers):
    other = _make_bookable_professor(client, admin_headers, "other")
    try:
        _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
        _book(client, student_headers, other["professor_id"], other["slot"])

        mine = client.get("/bookings/requests", headers=bookable_professor["faculty_headers"]).json()
        assert all(a["professor_id"] == bookable_professor["professor_id"] for a in mine)
        assert len(mine) == 1
    finally:
        _teardown_professor(other["professor_id"], other["faculty_email"])


def test_admin_sees_all_appointments(client, student_headers, bookable_professor, admin_headers):
    res = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    aid = res.json()["id"]
    all_appts = client.get("/bookings/admin", headers=admin_headers).json()
    assert any(a["id"] == aid for a in all_appts)


def test_requests_and_admin_endpoints_require_their_role(client, student_headers):
    assert client.get("/bookings/requests", headers=student_headers).status_code == 403
    assert client.get("/bookings/admin", headers=student_headers).status_code == 403


# --- concurrency ---


def test_two_accepts_for_the_same_slot_only_one_succeeds(client, student_headers, second_student_headers, bookable_professor):
    """Two separate threads both get a proposal pointing at the exact same
    slot; both students try to accept it at once - only one may confirm."""
    professor_id = bookable_professor["professor_id"]
    faculty_headers = bookable_professor["faculty_headers"]
    alt_slot = bookable_professor["slot"] + timedelta(minutes=15)

    first = _book(client, student_headers, professor_id, bookable_professor["slot"])
    aid1 = first.json()["id"]
    client.post(f"/bookings/{aid1}/propose", json={"slots": [alt_slot.isoformat()]}, headers=faculty_headers)

    second = _book(client, second_student_headers, professor_id, bookable_professor["slot"] + timedelta(minutes=30))
    aid2 = second.json()["id"]
    client.post(f"/bookings/{aid2}/propose", json={"slots": [alt_slot.isoformat()]}, headers=faculty_headers)

    results = []

    def accept(aid, headers):
        r = client.post(f"/bookings/{aid}/accept-proposal", json={"start_at": alt_slot.isoformat()}, headers=headers)
        results.append(r.status_code)

    t1 = threading.Thread(target=accept, args=(aid1, student_headers))
    t2 = threading.Thread(target=accept, args=(aid2, second_student_headers))
    t1.start()
    t2.start()
    t1.join()
    t2.join()

    assert sorted(results) == [200, 400]

    # Explicit cleanup (not relying on fixture teardown order) - second
    # student's appointment must be gone before second_student_headers'
    # own teardown tries to delete that user row.
    with Session(engine) as session:
        for aid in (aid1, aid2):
            session.exec(delete(Notification).where(Notification.appointment_id == aid))
            session.exec(delete(AppointmentEvent).where(AppointmentEvent.appointment_id == aid))
            session.exec(delete(AppointmentProposal).where(AppointmentProposal.appointment_id == aid))
            session.exec(delete(Appointment).where(Appointment.id == aid))
        session.commit()


def test_concurrent_double_booking_only_one_succeeds(client, bookable_professor):
    """Two students, confirmed via auto-confirm, race for the exact same
    slot - the partial unique index is the final word."""
    professor_id = bookable_professor["professor_id"]
    client.patch(
        f"/professors/{professor_id}/auto-confirm?enabled=true", headers=bookable_professor["faculty_headers"]
    )
    slot = bookable_professor["slot"]

    tokens = []
    for i in range(2):
        email = f"race{i}_be23@thapar.edu"
        client.post("/auth/register", json={"full_name": "Race Student", "email": email, "password": "RacePass123"})
        login = client.post("/auth/login", json={"email": email, "password": "RacePass123"})
        tokens.append(login.json()["access_token"])

    results = []

    def book(token):
        r = client.post(
            "/bookings",
            json={"professor_id": professor_id, "start_at": slot.isoformat(), "purpose": "Race"},
            headers={"Authorization": f"Bearer {token}"},
        )
        results.append(r.status_code)

    threads = [threading.Thread(target=book, args=(t,)) for t in tokens]
    for t in threads:
        t.start()
    for t in threads:
        t.join()

    assert sorted(results) == [201, 400]

    with Session(engine) as session:
        appt_ids = select(Appointment.id).where(Appointment.professor_id == professor_id)
        session.exec(delete(Notification).where(Notification.appointment_id.in_(appt_ids)))
        session.exec(delete(AppointmentEvent).where(AppointmentEvent.appointment_id.in_(appt_ids)))
        session.exec(delete(AppointmentProposal).where(AppointmentProposal.appointment_id.in_(appt_ids)))
        session.exec(delete(Appointment).where(Appointment.professor_id == professor_id))
        for i in range(2):
            session.exec(delete(User).where(User.email == f"race{i}_be23@thapar.edu"))
        session.commit()


# --- auto-confirm, max-per-day on confirm, blackouts (Phase 3 follow-ups) ---


def _set_max_per_day(professor_id: int, value: int):
    with Session(engine) as session:
        for window in session.exec(select(AvailabilityWindow).where(AvailabilityWindow.professor_id == professor_id)):
            window.max_per_day = value
            session.add(window)
        session.commit()


def _enable_auto_confirm(client, bookable_professor):
    res = client.patch(
        f"/professors/{bookable_professor['professor_id']}/auto-confirm",
        params={"enabled": True},
        headers=bookable_professor["faculty_headers"],
    )
    assert res.status_code == 200


def test_auto_confirm_is_off_by_default_and_toggleable(client, student_headers, bookable_professor):
    me = client.get("/professors/me", headers=bookable_professor["faculty_headers"]).json()
    assert me["auto_confirm_bookings"] is False

    _enable_auto_confirm(client, bookable_professor)
    res = _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    assert res.status_code == 201
    assert res.json()["status"] == "confirmed"


def test_auto_confirm_toggle_forbidden_for_other_users(client, student_headers, bookable_professor):
    res = client.patch(
        f"/professors/{bookable_professor['professor_id']}/auto-confirm",
        params={"enabled": True},
        headers=student_headers,
    )
    assert res.status_code == 403


def test_auto_confirm_enforces_max_per_day(client, student_headers, second_student_headers, bookable_professor):
    _set_max_per_day(bookable_professor["professor_id"], 1)
    _enable_auto_confirm(client, bookable_professor)
    slot = bookable_professor["slot"]

    assert _book(client, student_headers, bookable_professor["professor_id"], slot).json()["status"] == "confirmed"
    res = _book(client, second_student_headers, bookable_professor["professor_id"], slot + timedelta(minutes=15))
    assert res.status_code == 400
    assert "no more slots" in res.json()["detail"]


def test_auto_confirm_rejects_occupied_slot(client, student_headers, second_student_headers, bookable_professor):
    _enable_auto_confirm(client, bookable_professor)
    slot = bookable_professor["slot"]
    assert _book(client, student_headers, bookable_professor["professor_id"], slot).status_code == 201

    res = _book(client, second_student_headers, bookable_professor["professor_id"], slot)
    assert res.status_code == 400


def test_auto_confirm_rejects_slot_held_by_a_proposal(client, student_headers, second_student_headers, bookable_professor):
    slot = bookable_professor["slot"]
    held = slot + timedelta(minutes=30)
    aid = _book(client, student_headers, bookable_professor["professor_id"], slot).json()["id"]
    client.post(f"/bookings/{aid}/propose", json={"slots": [held.isoformat()]}, headers=bookable_professor["faculty_headers"])

    _enable_auto_confirm(client, bookable_professor)
    res = _book(client, second_student_headers, bookable_professor["professor_id"], held)
    assert res.status_code == 400
    assert "no longer available" in res.json()["detail"]


def test_auto_confirm_rejects_student_overlap(client, student_headers, admin_headers, bookable_professor):
    other = _make_bookable_professor(client, admin_headers, "overlap")
    try:
        slot = bookable_professor["slot"]
        aid = _book(client, student_headers, bookable_professor["professor_id"], slot).json()["id"]
        client.post(f"/bookings/{aid}/confirm", headers=bookable_professor["faculty_headers"])

        _enable_auto_confirm(client, other)
        res = _book(client, student_headers, other["professor_id"], slot)
        assert res.status_code == 400
        assert "overlaps" in res.json()["detail"]
    finally:
        _teardown_professor(other["professor_id"], other["faculty_email"])


def test_confirm_enforces_max_per_day(client, student_headers, second_student_headers, bookable_professor):
    _set_max_per_day(bookable_professor["professor_id"], 1)
    slot = bookable_professor["slot"]
    first = _book(client, student_headers, bookable_professor["professor_id"], slot).json()["id"]
    second = _book(client, second_student_headers, bookable_professor["professor_id"], slot + timedelta(minutes=15)).json()["id"]

    assert client.post(f"/bookings/{first}/confirm", headers=bookable_professor["faculty_headers"]).status_code == 200
    res = client.post(f"/bookings/{second}/confirm", headers=bookable_professor["faculty_headers"])
    assert res.status_code == 400
    assert "no more slots" in res.json()["detail"]


def test_confirm_rejects_slot_held_by_a_proposal(client, student_headers, second_student_headers, bookable_professor):
    slot = bookable_professor["slot"]
    held = slot + timedelta(minutes=30)
    first = _book(client, student_headers, bookable_professor["professor_id"], slot).json()["id"]
    client.post(f"/bookings/{first}/propose", json={"slots": [held.isoformat()]}, headers=bookable_professor["faculty_headers"])

    second = _book(client, second_student_headers, bookable_professor["professor_id"], held).json()["id"]
    res = client.post(f"/bookings/{second}/confirm", headers=bookable_professor["faculty_headers"])
    assert res.status_code == 400


def test_window_validation_rejects_bad_input(client, bookable_professor):
    url = f"/professors/{bookable_professor['professor_id']}/availability/windows"
    headers = bookable_professor["faculty_headers"]
    base = {"weekday": 1, "start_time": "10:00:00", "end_time": "11:00:00", "slot_minutes": 15}
    assert client.post(url, json={**base, "slot_minutes": 0}, headers=headers).status_code == 422
    assert client.post(url, json={**base, "weekday": 7}, headers=headers).status_code == 422
    assert client.post(url, json={**base, "end_time": "09:00:00"}, headers=headers).status_code == 422
    assert client.post(url, json=base, headers=headers).status_code == 200


def test_blackout_list_create_delete(client, student_headers, bookable_professor):
    pid = bookable_professor["professor_id"]
    url = f"/professors/{pid}/availability/blackouts"
    headers = bookable_professor["faculty_headers"]
    day = bookable_professor["slot"].date()

    created = client.post(url, json={"date": day.isoformat(), "reason": "Conference"}, headers=headers)
    assert created.status_code == 200
    listed = client.get(url, headers=headers).json()
    assert [b["date"] for b in listed] == [day.isoformat()]

    # A blacked-out day has no slots and can't be booked.
    slots = client.get(f"/professors/{pid}/available-slots", headers=student_headers).json()
    assert not any(s.startswith(day.isoformat()) for s in slots)
    assert _book(client, student_headers, pid, bookable_professor["slot"]).status_code == 400

    assert client.delete(f"{url}/{created.json()['id']}", headers=headers).status_code == 200
    assert client.get(url, headers=headers).json() == []
    assert _book(client, student_headers, pid, bookable_professor["slot"]).status_code == 201


def test_blackouts_only_manageable_by_owner_or_admin(client, student_headers, admin_headers, bookable_professor):
    pid = bookable_professor["professor_id"]
    url = f"/professors/{pid}/availability/blackouts"
    created = client.post(url, json={"date": "2030-01-07"}, headers=admin_headers)
    assert created.status_code == 200

    assert client.get(url, headers=student_headers).status_code == 403
    assert client.delete(f"{url}/{created.json()['id']}", headers=student_headers).status_code == 403
    # Wrong professor in the path doesn't reach another professor's blackout.
    assert client.delete(f"/professors/999999999/availability/blackouts/{created.json()['id']}", headers=admin_headers).status_code == 404
    assert client.delete(f"{url}/{created.json()['id']}", headers=admin_headers).status_code == 200


# --- slot rules ---


def _slots(client, headers, professor_id):
    return [datetime.fromisoformat(s) for s in client.get(f"/professors/{professor_id}/available-slots", headers=headers).json()]


def test_slot_must_end_inside_the_window(client, student_headers, bookable_professor):
    professor_id = bookable_professor["professor_id"]
    with Session(engine) as session:
        window = session.exec(select(AvailabilityWindow).where(AvailabilityWindow.professor_id == professor_id)).one()
        window.slot_minutes = 40  # 10:00-11:30 fits 10:00 and 10:40; 11:20 would run to 12:00
        session.add(window)
        session.commit()
    late = bookable_professor["slot"] + timedelta(minutes=80)
    assert _book(client, student_headers, professor_id, late).status_code == 400


def test_booking_needs_a_timezone(client, student_headers, bookable_professor):
    naive = bookable_professor["slot"].replace(tzinfo=None)
    assert _book(client, student_headers, bookable_professor["professor_id"], naive).status_code == 422


def test_overlapping_windows_list_each_slot_once_and_hide_overlaps(client, student_headers, bookable_professor):
    professor_id, slot = bookable_professor["professor_id"], bookable_professor["slot"]
    with Session(engine) as session:  # same hours, 30-minute slots
        session.add(AvailabilityWindow(professor_id=professor_id, weekday=0, start_time=slot.time(),
                                       end_time=(slot + timedelta(minutes=90)).time(), slot_minutes=30))
        session.commit()
    before = _slots(client, student_headers, professor_id)
    assert len(before) == len(set(before))

    aid = _book(client, student_headers, professor_id, slot + timedelta(minutes=15)).json()["id"]
    assert client.post(f"/bookings/{aid}/confirm", headers=bookable_professor["faculty_headers"]).status_code == 200
    after = _slots(client, student_headers, professor_id)
    assert slot + timedelta(minutes=15) not in after
    assert slot + timedelta(minutes=45) in after


def test_full_day_offers_no_more_slots(client, student_headers, bookable_professor):
    professor_id, slot = bookable_professor["professor_id"], bookable_professor["slot"]
    with Session(engine) as session:
        window = session.exec(select(AvailabilityWindow).where(AvailabilityWindow.professor_id == professor_id)).one()
        window.max_per_day = 1
        session.add(window)
        session.commit()
    aid = _book(client, student_headers, professor_id, slot).json()["id"]
    client.post(f"/bookings/{aid}/confirm", headers=bookable_professor["faculty_headers"])
    assert not [s for s in _slots(client, student_headers, professor_id) if s.astimezone(CAMPUS_TZ).date() == slot.date()]


def test_accepting_a_proposal_that_overlaps_a_confirmed_meeting_fails(
    client, student_headers, second_student_headers, bookable_professor
):
    professor_id, slot = bookable_professor["professor_id"], bookable_professor["slot"]
    faculty = bookable_professor["faculty_headers"]
    first = _book(client, student_headers, professor_id, slot).json()["id"]
    client.post(f"/bookings/{first}/propose", json={"slots": [(slot + timedelta(minutes=30)).isoformat()]}, headers=faculty)
    second = _book(client, second_student_headers, professor_id, slot + timedelta(minutes=15)).json()["id"]
    client.post(f"/bookings/{second}/confirm", headers=faculty)
    with Session(engine) as session:  # as if slots were longer when it was booked
        meeting = session.get(Appointment, second)
        meeting.end_at += timedelta(minutes=10)
        session.add(meeting)
        session.commit()
    accepted = client.post(f"/bookings/{first}/accept-proposal",
                           json={"start_at": (slot + timedelta(minutes=30)).isoformat()}, headers=student_headers)
    # second_student_headers deletes its user on teardown, before the professor fixture clears the thread
    with Session(engine) as session:
        for model in (Notification, AppointmentEvent):
            session.exec(delete(model).where(model.appointment_id == second))
        session.exec(delete(Appointment).where(Appointment.id == second))
        session.commit()
    assert accepted.status_code == 400


def test_request_notification_shows_campus_time(client, student_headers, bookable_professor):
    _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    message = client.get("/notifications/mine", headers=bookable_professor["faculty_headers"]).json()[0]["message"]
    assert "10:00 AM" in message and "+0" not in message


def test_delete_professor_with_availability_is_a_400(client, admin_headers, bookable_professor):
    professor_id = bookable_professor["professor_id"]
    client.delete(f"/professors/{professor_id}/link-user", headers=admin_headers)
    assert client.delete(f"/professors/{professor_id}", headers=admin_headers).status_code == 400


def test_admin_status_filter(client, admin_headers, student_headers, bookable_professor):
    _book(client, student_headers, bookable_professor["professor_id"], bookable_professor["slot"])
    rows = client.get("/bookings/admin?status=pending", headers=admin_headers).json()
    assert rows and {r["status"] for r in rows} == {"pending"}
    assert client.get("/bookings/admin?status=bogus", headers=admin_headers).status_code == 422
