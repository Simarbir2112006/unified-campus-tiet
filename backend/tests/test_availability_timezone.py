"""Availability is campus wall-clock (IST); only storage/comparison is UTC."""
from datetime import datetime, time, timedelta, timezone

import pytest
from sqlmodel import Session, delete, select

from app.core.security import get_password_hash
from app.db.session import engine
from app.models.booking import Appointment, AppointmentStatus, AvailabilityBlackout, AvailabilityWindow
from app.models.professor import Professor
from app.models.user import User
from app.services.booking import (
    CAMPUS_TZ,
    BookingError,
    _assert_max_per_day,
    _matching_window,
    available_slots,
)

STUDENT_EMAIL = "tz.student_be23@thapar.edu"


@pytest.fixture()
def setup():
    with Session(engine) as session:
        prof = Professor(name="TZ Test Professor", department="Testing", designation="Professor",
                         official_email="tz.test@example.com")
        student = User(email=STUDENT_EMAIL, full_name="TZ Student", hashed_password=get_password_hash("TzStudentPass123"))
        session.add(prof)
        session.add(student)
        session.commit()
        session.refresh(prof)
        session.refresh(student)
        ids = (prof.id, student.id)
    yield ids
    with Session(engine) as session:
        session.exec(delete(Appointment).where(Appointment.professor_id == ids[0]))
        session.exec(delete(AvailabilityBlackout).where(AvailabilityBlackout.professor_id == ids[0]))
        session.exec(delete(AvailabilityWindow).where(AvailabilityWindow.professor_id == ids[0]))
        session.exec(delete(Professor).where(Professor.id == ids[0]))
        session.exec(delete(User).where(User.id == ids[1]))
        session.commit()


def _ist_day(days_ahead: int):
    return datetime.now(CAMPUS_TZ).date() + timedelta(days=days_ahead)


def _window(session, prof_id, day, start, end, **kw):
    session.add(AvailabilityWindow(professor_id=prof_id, weekday=day.weekday(), start_time=start,
                                   end_time=end, slot_minutes=kw.pop("slot_minutes", 60), **kw))
    session.commit()


def test_window_14_to_16_yields_2pm_ist_slots(setup):
    prof_id, _ = setup
    day = _ist_day(3)  # a Tuesday-like weekday within the horizon; works for any weekday
    with Session(engine) as session:
        _window(session, prof_id, day, time(14), time(16))
        slots = [s for s in available_slots(session, prof_id) if s.astimezone(CAMPUS_TZ).date() == day]
    assert [s.astimezone(CAMPUS_TZ).strftime("%H:%M") for s in slots] == ["14:00", "15:00"]
    assert slots[0].astimezone(timezone.utc).strftime("%H:%M") == "08:30"  # not 14:00 UTC


def test_blackout_blocks_the_ist_day_not_the_utc_day(setup):
    prof_id, _ = setup
    day = _ist_day(3)
    with Session(engine) as session:
        # 00:30-02:30 IST is the previous day in UTC.
        _window(session, prof_id, day, time(0, 30), time(2, 30))
        session.add(AvailabilityBlackout(professor_id=prof_id, date=day - timedelta(days=1)))
        session.commit()
        assert len([s for s in available_slots(session, prof_id) if s.astimezone(CAMPUS_TZ).date() == day]) == 2
        session.add(AvailabilityBlackout(professor_id=prof_id, date=day))
        session.commit()
        assert not [s for s in available_slots(session, prof_id) if s.astimezone(CAMPUS_TZ).date() == day]
        # Booking-time validation agrees with the slot generator.
        start = datetime.combine(day, time(0, 30), tzinfo=CAMPUS_TZ)
        from app.services.booking import _validate_requested_slot
        prof = session.get(Professor, prof_id)
        with pytest.raises(BookingError, match="unavailable"):
            _validate_requested_slot(session, prof, start)


def test_max_per_day_counts_ist_days(setup):
    prof_id, student_id = setup
    day = _ist_day(3)
    late_prev = datetime.combine(day - timedelta(days=1), time(23, 30), tzinfo=CAMPUS_TZ)  # same UTC day as 00:30 IST
    early = datetime.combine(day, time(0, 30), tzinfo=CAMPUS_TZ)
    with Session(engine) as session:
        _window(session, prof_id, day, time(0, 0), time(1, 0), max_per_day=1)
        session.add(Appointment(professor_id=prof_id, student_user_id=student_id, start_at=late_prev,
                                end_at=late_prev + timedelta(minutes=15), purpose="x",
                                status=AppointmentStatus.CONFIRMED))
        session.commit()
        prof = session.get(Professor, prof_id)
        window = session.exec(select(AvailabilityWindow).where(AvailabilityWindow.professor_id == prof_id)).one()
        _assert_max_per_day(session, prof, window, early)  # different IST day: allowed
        with pytest.raises(BookingError, match="no more slots"):
            _assert_max_per_day(session, prof, window, late_prev + timedelta(minutes=15))  # same IST day


def test_midnight_boundaries(setup):
    prof_id, _ = setup
    day = _ist_day(3)
    with Session(engine) as session:
        _window(session, prof_id, day, time(23, 0), time(23, 59), slot_minutes=30)
        slots = [s for s in available_slots(session, prof_id) if s.astimezone(CAMPUS_TZ).date() == day]
        assert [s.astimezone(CAMPUS_TZ).strftime("%H:%M") for s in slots] == ["23:00"]  # 23:30 would end past 23:59
        assert _matching_window(session, prof_id, datetime.combine(day, time(23, 0), tzinfo=CAMPUS_TZ))
        # 00:00 IST the next day is outside it, even though it is still the same UTC day.
        assert _matching_window(session, prof_id, datetime.combine(day + timedelta(days=1), time(0, 0), tzinfo=CAMPUS_TZ)) is None
        # A UTC-clock reading of the same instant must not match a 23:00 window.
        assert _matching_window(session, prof_id, datetime.combine(day, time(23, 0), tzinfo=timezone.utc)) is None
