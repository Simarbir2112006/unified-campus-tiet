"""Fictional demo data for the appointment-booking module.

Creates two demo accounts, links the demo faculty account to a real seeded
professor, and gives that professor a full week of availability windows -
enough to manually exercise the whole booking flow (book -> confirm -> admin
overview) without clicking through registration/admin-linking first.

**Demo-only. Delete before any real deployment**:

    docker compose exec backend python -m seed.seed_booking_demo --delete

Run with: docker compose exec backend python -m seed.seed_booking_demo

Idempotent - matched by email (users) and by (professor_id, weekday)
(availability windows). Safe to run repeatedly; never touches real accounts
or appointments created through the app.
"""

import argparse

from sqlmodel import Session, select

from app.core.security import get_password_hash
from app.db.session import engine
from app.models.booking import Appointment, AvailabilityWindow
from app.models.professor import Professor
from app.models.user import User

DEMO_STUDENT_EMAIL = "browsertest.student@thapar.edu"
DEMO_STUDENT_PASSWORD = "Student@123"
DEMO_FACULTY_EMAIL = "browsertest.faculty@thapar.edu"
DEMO_FACULTY_PASSWORD = "Faculty@123"
DEMO_PROFESSOR_NAME = "Dr. Neeraj Kumar"
DEMO_WINDOW = {"start_time": "18:00:00", "end_time": "19:00:00", "slot_minutes": 15, "max_per_day": 4}


def _upsert_user(session: Session, email: str, full_name: str, role: str, password: str) -> User:
    user = session.exec(select(User).where(User.email == email)).first()
    if user is None:
        user = User(email=email, full_name=full_name, role=role, hashed_password=get_password_hash(password))
    else:
        user.full_name = full_name
        user.role = role
        user.hashed_password = get_password_hash(password)
    session.add(user)
    session.commit()
    session.refresh(user)
    return user


def seed(session: Session) -> str:
    professor = session.exec(select(Professor).where(Professor.name == DEMO_PROFESSOR_NAME)).first()
    if professor is None:
        raise RuntimeError(
            f"No professor named {DEMO_PROFESSOR_NAME!r} found - run seed_professors/import_profs first."
        )

    _upsert_user(session, DEMO_STUDENT_EMAIL, "Browser Test Student", "student", DEMO_STUDENT_PASSWORD)
    faculty = _upsert_user(session, DEMO_FACULTY_EMAIL, "Browser Test Faculty", "faculty", DEMO_FACULTY_PASSWORD)

    professor.linked_user_id = faculty.id
    session.add(professor)
    session.commit()

    for weekday in range(7):
        window = session.exec(
            select(AvailabilityWindow).where(
                AvailabilityWindow.professor_id == professor.id,
                AvailabilityWindow.weekday == weekday,
            )
        ).first()
        if window is None:
            window = AvailabilityWindow(professor_id=professor.id, weekday=weekday, **DEMO_WINDOW)
        else:
            for field, value in DEMO_WINDOW.items():
                setattr(window, field, value)
        session.add(window)
    session.commit()

    return (
        f"Demo ready: student={DEMO_STUDENT_EMAIL}/{DEMO_STUDENT_PASSWORD}, "
        f"faculty={DEMO_FACULTY_EMAIL}/{DEMO_FACULTY_PASSWORD}, "
        f"linked to {DEMO_PROFESSOR_NAME!r} (id={professor.id})"
    )


def delete(session: Session) -> str:
    # Appointments are only deleted for the demo student specifically (not
    # "all appointments for this professor") so a real student's booking
    # with the same real professor is never touched by this script.
    student = session.exec(select(User).where(User.email == DEMO_STUDENT_EMAIL)).first()
    removed_appointments = 0
    if student is not None:
        appointments = session.exec(
            select(Appointment).where(Appointment.student_user_id == student.id)
        ).all()
        for appointment in appointments:
            session.delete(appointment)
            removed_appointments += 1
        session.commit()

    professor = session.exec(select(Professor).where(Professor.name == DEMO_PROFESSOR_NAME)).first()
    removed_windows = 0
    if professor is not None:
        windows = session.exec(
            select(AvailabilityWindow).where(AvailabilityWindow.professor_id == professor.id)
        ).all()
        for window in windows:
            session.delete(window)
            removed_windows += 1
        professor.linked_user_id = None
        session.add(professor)
    session.commit()

    removed_users = 0
    for email in (DEMO_STUDENT_EMAIL, DEMO_FACULTY_EMAIL):
        user = session.exec(select(User).where(User.email == email)).first()
        if user is not None:
            session.delete(user)
            removed_users += 1

    session.commit()
    return (
        f"Removed {removed_users} demo user(s), {removed_windows} demo availability window(s), "
        f"and {removed_appointments} demo appointment(s)."
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--delete", action="store_true", help="Remove the demo data instead of creating it")
    args = parser.parse_args()

    with Session(engine) as session:
        message = delete(session) if args.delete else seed(session)
    print(message)


if __name__ == "__main__":
    main()
