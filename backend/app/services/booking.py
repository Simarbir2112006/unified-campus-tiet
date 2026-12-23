from collections import Counter
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from app.models.booking import (
    ACTIVE_THREAD_STATUSES,
    MAX_ACTIVE_THREADS_PER_STUDENT,
    MAX_PROPOSALS_PER_ROUND,
    MAX_ROUNDS_PER_THREAD,
    PENDING_EXPIRY_HOURS,
    PROPOSAL_EXPIRY_HOURS,
    PURPOSE_MAX_LENGTH,
    Appointment,
    AppointmentEvent,
    AppointmentProposal,
    AppointmentStatus,
    AvailabilityBlackout,
    AvailabilityWindow,
)
from app.models.professor import Professor
from app.models.timetable import TimetableEntry, TimetableGroup, TimetableVersion
from app.models.user import User
from app.services.notifications import notify

CANCELLATION_CUTOFF_HOURS = 2
BOOKING_HORIZON_DAYS = 14
NO_SHOW_WINDOW_HOURS = 48

# Availability windows, blackout dates, daily limits and class times are campus
# wall-clock (IST). Appointments are stored as UTC instants; convert only at the edge.
CAMPUS_TZ = ZoneInfo("Asia/Kolkata")


def to_campus_time(moment: datetime) -> datetime:
    """The instant in IST (a naive datetime is taken as UTC, as before)."""
    return moment.replace(tzinfo=timezone.utc).astimezone(CAMPUS_TZ) if moment.tzinfo is None else moment.astimezone(CAMPUS_TZ)


def _campus_day_bounds(day: date) -> tuple[datetime, datetime]:
    start = datetime.combine(day, datetime.min.time(), tzinfo=CAMPUS_TZ)
    return start, datetime.combine(day + timedelta(days=1), datetime.min.time(), tzinfo=CAMPUS_TZ)

# Statuses that still occupy the student's calendar for overlap purposes -
# only a CONFIRMED appointment actually holds time; pending/proposed don't.
_OVERLAP_BLOCKING_STATUSES = (AppointmentStatus.CONFIRMED,)


class BookingError(ValueError):
    """A business-rule violation - safe to show to the user. Routers map
    this to 400."""


class IllegalTransitionError(BookingError):
    """Wrong actor, or the appointment isn't in a status that allows the
    requested action. Routers map this to 409."""


def _log_event(
    session: Session,
    appointment: Appointment,
    actor_user_id: int | None,
    actor_role: str,
    action: str,
    note: str | None = None,
) -> None:
    session.add(
        AppointmentEvent(
            appointment_id=appointment.id,
            actor_user_id=actor_user_id,
            actor_role=actor_role,
            action=action,
            note=note,
        )
    )


def _other_party(session: Session, professor: Professor, appointment: Appointment, actor_user_id: int | None) -> User | None:
    """The user who should be notified of a transition - whichever side of
    the thread didn't just act."""
    if actor_user_id == appointment.student_user_id:
        target_id = professor.linked_user_id
    else:
        target_id = appointment.student_user_id
    if target_id is None:
        return None
    return session.get(User, target_id)


def _actor_role_for(professor: Professor, appointment: Appointment, user: User) -> str | None:
    if user.role == "admin":
        return "admin"
    if appointment.student_user_id == user.id:
        return "student"
    if professor.linked_user_id == user.id:
        return "faculty"
    return None


def is_bookable(session: Session, professor: Professor) -> bool:
    """Linked to a user account, with at least one published availability
    window - otherwise shown as "Not bookable online" in the UI."""
    if professor.linked_user_id is None:
        return False
    return (
        session.exec(
            select(AvailabilityWindow).where(AvailabilityWindow.professor_id == professor.id)
        ).first()
        is not None
    )


def available_slots(session: Session, professor_id: int) -> list[datetime]:
    """Open slots over the next BOOKING_HORIZON_DAYS. Only CONFIRMED
    appointments and actively-held proposal slots remove a slot from this
    list - a PENDING request does not hold anything."""
    windows = session.exec(
        select(AvailabilityWindow).where(AvailabilityWindow.professor_id == professor_id)
    ).all()
    if not windows:
        return []

    blackout_dates = set(
        session.exec(
            select(AvailabilityBlackout.date).where(AvailabilityBlackout.professor_id == professor_id)
        ).all()
    )
    confirmed = session.exec(
        select(Appointment.start_at, Appointment.end_at).where(
            Appointment.professor_id == professor_id,
            Appointment.status == AppointmentStatus.CONFIRMED,
        )
    ).all()
    confirmed_per_day = Counter(to_campus_time(start).date() for start, _ in confirmed)
    held_starts = set(_held_proposal_starts(session, professor_id))

    now = datetime.now(timezone.utc)
    today = to_campus_time(now).date()
    slots: set[datetime] = set()  # a set: windows may overlap

    for offset in range(BOOKING_HORIZON_DAYS):
        day = today + timedelta(days=offset)
        if day in blackout_dates:
            continue
        for window in windows:
            if window.weekday != day.weekday():
                continue
            if window.max_per_day is not None and confirmed_per_day[day] >= window.max_per_day:
                continue
            slot_start = datetime.combine(day, window.start_time, tzinfo=CAMPUS_TZ)
            window_end = datetime.combine(day, window.end_time, tzinfo=CAMPUS_TZ)
            step = timedelta(minutes=window.slot_minutes)
            while slot_start + step <= window_end:
                taken = any(start < slot_start + step and end > slot_start for start, end in confirmed)
                if slot_start > now and not taken and slot_start not in held_starts:
                    slots.add(slot_start.astimezone(timezone.utc))
                slot_start += step

    return sorted(slots)


def _held_proposal_starts(
    session: Session, professor_id: int, exclude_appointment_id: int | None = None
) -> list[datetime]:
    """Slots currently offered as live proposals (status still
    RESCHEDULE_PROPOSED, current round, not yet expired) - held for that
    student and excluded from everyone else's available_slots."""
    query = select(Appointment).where(
        Appointment.professor_id == professor_id,
        Appointment.status == AppointmentStatus.RESCHEDULE_PROPOSED,
    )
    if exclude_appointment_id is not None:
        query = query.where(Appointment.id != exclude_appointment_id)
    threads = session.exec(query).all()
    starts: list[datetime] = []
    for thread in threads:
        if _is_expired(session, thread):
            continue
        proposals = session.exec(
            select(AppointmentProposal).where(
                AppointmentProposal.appointment_id == thread.id,
                AppointmentProposal.round == thread.round,
            )
        ).all()
        starts.extend(p.start_at for p in proposals)
    return starts


def _matching_window(session: Session, professor_id: int, start_at: datetime) -> AvailabilityWindow | None:
    local = to_campus_time(start_at)
    windows = session.exec(
        select(AvailabilityWindow).where(
            AvailabilityWindow.professor_id == professor_id,
            AvailabilityWindow.weekday == local.weekday(),
        )
    ).all()
    for window in windows:
        day = local.date()
        slot_start = datetime.combine(day, window.start_time, tzinfo=CAMPUS_TZ)
        window_end = datetime.combine(day, window.end_time, tzinfo=CAMPUS_TZ)
        if slot_start <= start_at and start_at + timedelta(minutes=window.slot_minutes) <= window_end:
            offset_seconds = (start_at - slot_start).total_seconds()
            if offset_seconds % (window.slot_minutes * 60) == 0:
                return window
    return None


def _validate_requested_slot(session: Session, professor: Professor, start_at: datetime) -> AvailabilityWindow:
    """Shared validation for any slot a student requests (initial booking or
    a new round): future, within horizon, matches a window, not blacked out."""
    now = datetime.now(timezone.utc)
    if start_at <= now:
        raise BookingError("Cannot book a slot in the past")
    if start_at > now + timedelta(days=BOOKING_HORIZON_DAYS):
        raise BookingError(f"Slots can only be booked up to {BOOKING_HORIZON_DAYS} days in advance")

    window = _matching_window(session, professor.id, start_at)
    if window is None:
        raise BookingError("That slot is not within the professor's availability")

    if session.exec(
        select(AvailabilityBlackout).where(
            AvailabilityBlackout.professor_id == professor.id,
            AvailabilityBlackout.date == to_campus_time(start_at).date(),
        )
    ).first():
        raise BookingError("That date is unavailable")

    return window


def _validate_proposed_slot(session: Session, professor: Professor, start_at: datetime) -> None:
    """Looser validation for a professor's counter-proposal: must come from
    their own availability and not be blacked out, but max-per-day/overlap
    is deliberately not enforced here (professors know their own calendar;
    the real guard is the partial unique index at accept time)."""
    now = datetime.now(timezone.utc)
    if start_at <= now:
        raise BookingError("Cannot propose a slot in the past")
    if _matching_window(session, professor.id, start_at) is None:
        raise BookingError("That slot is not within your availability")
    if session.exec(
        select(AvailabilityBlackout).where(
            AvailabilityBlackout.professor_id == professor.id,
            AvailabilityBlackout.date == to_campus_time(start_at).date(),
        )
    ).first():
        raise BookingError("That date is unavailable")


def _assert_max_per_day(session: Session, professor: Professor, window: AvailabilityWindow, start_at: datetime) -> None:
    if window.max_per_day is None:
        return
    day_start, day_end = _campus_day_bounds(to_campus_time(start_at).date())
    same_day_count = session.exec(
        select(func.count())
        .select_from(Appointment)
        .where(
            Appointment.professor_id == professor.id,
            Appointment.status == AppointmentStatus.CONFIRMED,
            Appointment.start_at >= day_start,
            Appointment.start_at < day_end,
        )
    ).one()
    if same_day_count >= window.max_per_day:
        raise BookingError("This professor has no more slots available that day")


def _professor_is_busy(
    session: Session, professor_id: int, start_at: datetime, end_at: datetime, exclude_appointment_id: int | None = None
) -> bool:
    """Another CONFIRMED appointment with this professor overlaps the slot."""
    query = select(Appointment.id).where(
        Appointment.professor_id == professor_id,
        Appointment.status == AppointmentStatus.CONFIRMED,
        Appointment.start_at < end_at,
        Appointment.end_at > start_at,
    )
    if exclude_appointment_id is not None:
        query = query.where(Appointment.id != exclude_appointment_id)
    return session.exec(query).first() is not None


def _assert_slot_free(
    session: Session, professor_id: int, start_at: datetime, end_at: datetime, exclude_appointment_id: int | None = None
) -> None:
    """Slot occupancy: the professor isn't busy, and the slot isn't held by
    another student's live proposal."""
    if _professor_is_busy(
        session, professor_id, start_at, end_at, exclude_appointment_id
    ) or start_at in _held_proposal_starts(session, professor_id, exclude_appointment_id):
        raise BookingError("That slot is no longer available")


def _assert_no_student_overlap(
    session: Session, student_user_id: int, start_at: datetime, end_at: datetime, exclude_appointment_id: int | None = None
) -> None:
    query = select(Appointment).where(
        Appointment.student_user_id == student_user_id,
        Appointment.status.in_(_OVERLAP_BLOCKING_STATUSES),
        Appointment.start_at < end_at,
        Appointment.end_at > start_at,
    )
    if exclude_appointment_id is not None:
        query = query.where(Appointment.id != exclude_appointment_id)
    if session.exec(query).first():
        raise BookingError("You already have a confirmed appointment that overlaps this time")


def _assert_thread_limits(session: Session, student_user_id: int, professor_id: int) -> None:
    # Lazily expire any stale threads first so they don't incorrectly count
    # against the limits below.
    active_threads = session.exec(
        select(Appointment).where(
            Appointment.student_user_id == student_user_id,
            Appointment.status.in_(ACTIVE_THREAD_STATUSES),
        )
    ).all()
    still_active = [expire_if_due(session, t) for t in active_threads]
    still_active = [t for t in still_active if t.status in ACTIVE_THREAD_STATUSES]

    if any(t.professor_id == professor_id for t in still_active):
        raise BookingError("You already have an active request with this professor")

    if len(still_active) >= MAX_ACTIVE_THREADS_PER_STUDENT:
        raise BookingError(f"You already have {MAX_ACTIVE_THREADS_PER_STUDENT} active appointment requests")


def create_appointment(
    session: Session,
    professor: Professor,
    student: User,
    start_at: datetime,
    purpose: str,
    group_code: str | None = None,
) -> Appointment:
    purpose = (purpose or "").strip()
    if not purpose:
        raise BookingError("Purpose is required")
    if len(purpose) > PURPOSE_MAX_LENGTH:
        raise BookingError(f"Purpose must be {PURPOSE_MAX_LENGTH} characters or fewer")
    if not is_bookable(session, professor):
        raise BookingError("This professor is not bookable online")

    window = _validate_requested_slot(session, professor, start_at)
    _assert_max_per_day(session, professor, window, start_at)
    _assert_thread_limits(session, student.id, professor.id)

    end_at = start_at + timedelta(minutes=window.slot_minutes)
    auto_confirm = professor.auto_confirm_bookings
    if auto_confirm:
        _assert_slot_free(session, professor.id, start_at, end_at)
        _assert_no_student_overlap(session, student.id, start_at, end_at)

    status = AppointmentStatus.CONFIRMED if auto_confirm else AppointmentStatus.PENDING
    appointment = Appointment(
        professor_id=professor.id,
        student_user_id=student.id,
        start_at=start_at,
        end_at=end_at,
        purpose=purpose,
        group_code=group_code,
        status=status,
    )
    session.add(appointment)
    try:
        session.flush()
    except IntegrityError:
        session.rollback()
        raise BookingError("That slot was just booked by someone else")

    _log_event(session, appointment, student.id, "student", "requested", note=purpose)
    session.commit()
    session.refresh(appointment)

    faculty_user = session.get(User, professor.linked_user_id) if professor.linked_user_id else None
    if faculty_user:
        when = to_campus_time(start_at).strftime("%a %d %b, %I:%M %p")
        message = (
            f"New appointment confirmed with {student.full_name} for {when}."
            if auto_confirm
            else f"New appointment request from {student.full_name} for {when}."
        )
        notify(session, faculty_user, appointment, message)

    if auto_confirm:
        _auto_decline_competing_pending(session, appointment)

    return appointment


def _is_expired(session: Session, appointment: Appointment) -> bool:
    """Pure check, no mutation - used by read paths (available_slots,
    thread-limit checks) that must not have side effects."""
    if appointment.status == AppointmentStatus.PENDING:
        deadline = min(
            appointment.round_started_at + timedelta(hours=PENDING_EXPIRY_HOURS), appointment.start_at
        )
        return datetime.now(timezone.utc) >= deadline
    if appointment.status == AppointmentStatus.RESCHEDULE_PROPOSED:
        proposals = session.exec(
            select(AppointmentProposal).where(
                AppointmentProposal.appointment_id == appointment.id,
                AppointmentProposal.round == appointment.round,
            )
        ).all()
        default_deadline = appointment.round_started_at + timedelta(hours=PROPOSAL_EXPIRY_HOURS)
        earliest = min((p.start_at for p in proposals), default=default_deadline)
        deadline = min(default_deadline, earliest)
        return datetime.now(timezone.utc) >= deadline
    return False


def expire_if_due(session: Session, appointment: Appointment) -> Appointment:
    """Lazy expiry applied on read/act: mutates and commits if due."""
    if appointment.status not in (AppointmentStatus.PENDING, AppointmentStatus.RESCHEDULE_PROPOSED):
        return appointment
    if not _is_expired(session, appointment):
        return appointment

    professor = session.get(Professor, appointment.professor_id)
    appointment.status = AppointmentStatus.EXPIRED
    session.add(appointment)
    _log_event(session, appointment, None, "system", "expired")
    session.commit()
    session.refresh(appointment)

    student = session.get(User, appointment.student_user_id)
    faculty_user = session.get(User, professor.linked_user_id) if professor and professor.linked_user_id else None
    for user in (student, faculty_user):
        if user:
            notify(session, user, appointment, "An appointment request expired without a response.")
    return appointment


def sweep_expirations(session: Session) -> int:
    """Periodic sweep (in addition to lazy expiry-on-read) - catches threads
    nobody has looked at recently. Returns the number expired."""
    candidates = session.exec(
        select(Appointment).where(
            Appointment.status.in_((AppointmentStatus.PENDING, AppointmentStatus.RESCHEDULE_PROPOSED))
        )
    ).all()
    count = 0
    for appointment in candidates:
        before = appointment.status
        expire_if_due(session, appointment)
        if appointment.status != before:
            count += 1
    return count


def sweep_completions(session: Session) -> int:
    """CONFIRMED appointments past their end time become COMPLETED."""
    now = datetime.now(timezone.utc)
    due = session.exec(
        select(Appointment).where(
            Appointment.status == AppointmentStatus.CONFIRMED,
            Appointment.end_at <= now,
        )
    ).all()
    for appointment in due:
        appointment.status = AppointmentStatus.COMPLETED
        session.add(appointment)
        _log_event(session, appointment, None, "system", "completed")
    if due:
        session.commit()
    return len(due)


def _auto_decline_competing_pending(session: Session, confirmed: Appointment) -> None:
    """Once a slot is CONFIRMED, any other PENDING request for the exact
    same professor+start_at is no longer fulfillable."""
    competitors = session.exec(
        select(Appointment).where(
            Appointment.professor_id == confirmed.professor_id,
            Appointment.start_at == confirmed.start_at,
            Appointment.status == AppointmentStatus.PENDING,
            Appointment.id != confirmed.id,
        )
    ).all()
    for competitor in competitors:
        competitor.status = AppointmentStatus.DECLINED
        session.add(competitor)
        _log_event(session, competitor, None, "system", "auto_declined", note="Slot no longer available")
        session.commit()
        session.refresh(competitor)
        student = session.get(User, competitor.student_user_id)
        if student:
            notify(session, student, competitor, "That slot is no longer available - it was booked by another student.")


def transition_appointment(
    session: Session,
    appointment: Appointment,
    actor: User,
    action: str,
    *,
    note: str | None = None,
    proposed_slots: list[datetime] | None = None,
    chosen_slot: datetime | None = None,
    new_start_at: datetime | None = None,
    new_purpose: str | None = None,
) -> Appointment:
    """The single entry point for every status change on a thread. Checks
    actor + ownership, validates the (status, action) pair is legal, applies
    the side effects, logs an event, and notifies the other party."""
    professor = session.get(Professor, appointment.professor_id)
    if professor is None:
        raise BookingError("Professor not found")

    appointment = expire_if_due(session, appointment)

    role = _actor_role_for(professor, appointment, actor)
    if role is None:
        raise IllegalTransitionError("You are not a party to this appointment")

    status = appointment.status

    if action == "confirm":
        if status != AppointmentStatus.PENDING or role not in ("faculty", "admin"):
            raise IllegalTransitionError("This request can no longer be confirmed")
        student = session.get(User, appointment.student_user_id)
        _assert_slot_free(session, professor.id, appointment.start_at, appointment.end_at, appointment.id)
        window = _matching_window(session, professor.id, appointment.start_at)
        if window is not None:  # window removed since the request: nothing left to cap against
            _assert_max_per_day(session, professor, window, appointment.start_at)
        _assert_no_student_overlap(session, appointment.student_user_id, appointment.start_at, appointment.end_at, appointment.id)
        appointment.status = AppointmentStatus.CONFIRMED
        session.add(appointment)
        try:
            session.flush()
        except IntegrityError:
            session.rollback()
            raise BookingError("That slot was just confirmed for another request")
        _log_event(session, appointment, actor.id, role, "confirmed", note)
        session.commit()
        session.refresh(appointment)
        _auto_decline_competing_pending(session, appointment)
        if student:
            notify(session, student, appointment, "Your appointment request was confirmed.")

    elif action == "decline":
        if status != AppointmentStatus.PENDING or role not in ("faculty", "admin"):
            raise IllegalTransitionError("This request can no longer be declined")
        appointment.status = AppointmentStatus.DECLINED
        session.add(appointment)
        _log_event(session, appointment, actor.id, role, "declined", note)
        session.commit()
        session.refresh(appointment)
        student = session.get(User, appointment.student_user_id)
        if student:
            notify(session, student, appointment, "Your appointment request was declined.")

    elif action == "propose":
        if status != AppointmentStatus.PENDING or role not in ("faculty", "admin"):
            raise IllegalTransitionError("A reschedule can't be proposed for this request")
        slots = proposed_slots or []
        if not (1 <= len(slots) <= MAX_PROPOSALS_PER_ROUND):
            raise BookingError(f"Propose between 1 and {MAX_PROPOSALS_PER_ROUND} alternative slots")
        for slot in slots:
            _validate_proposed_slot(session, professor, slot)
            window = _matching_window(session, professor.id, slot)
            end = slot + timedelta(minutes=window.slot_minutes)
            session.add(
                AppointmentProposal(
                    appointment_id=appointment.id, round=appointment.round, start_at=slot, end_at=end, note=note
                )
            )
        appointment.status = AppointmentStatus.RESCHEDULE_PROPOSED
        session.add(appointment)
        _log_event(session, appointment, actor.id, role, "proposed", note)
        session.commit()
        session.refresh(appointment)
        student = session.get(User, appointment.student_user_id)
        if student:
            notify(session, student, appointment, "The professor proposed new times for your appointment.")

    elif action == "accept_proposal":
        if status != AppointmentStatus.RESCHEDULE_PROPOSED or role not in ("student", "admin"):
            raise IllegalTransitionError("There is no active proposal to accept")
        proposal = session.exec(
            select(AppointmentProposal).where(
                AppointmentProposal.appointment_id == appointment.id,
                AppointmentProposal.round == appointment.round,
                AppointmentProposal.start_at == chosen_slot,
            )
        ).first()
        if proposal is None:
            raise BookingError("That is not one of the proposed slots")
        # The unique index only catches an identical start; this also catches a partial overlap.
        if _professor_is_busy(session, professor.id, proposal.start_at, proposal.end_at, appointment.id):
            raise BookingError("That slot was just taken - ask the professor to propose another time")
        _assert_no_student_overlap(session, appointment.student_user_id, proposal.start_at, proposal.end_at, appointment.id)
        appointment.start_at = proposal.start_at
        appointment.end_at = proposal.end_at
        appointment.status = AppointmentStatus.CONFIRMED
        session.add(appointment)
        try:
            session.flush()
        except IntegrityError:
            session.rollback()
            raise BookingError("That slot was just taken - ask the professor to propose another time")
        _log_event(session, appointment, actor.id, role, "accepted_proposal", note)
        session.commit()
        session.refresh(appointment)
        _auto_decline_competing_pending(session, appointment)
        faculty_user = session.get(User, professor.linked_user_id) if professor.linked_user_id else None
        if faculty_user:
            notify(session, faculty_user, appointment, "The student accepted your proposed time.")

    elif action == "request_other_day":
        if status != AppointmentStatus.RESCHEDULE_PROPOSED or role not in ("student", "admin"):
            raise IllegalTransitionError("There is no active proposal to respond to")
        if appointment.round >= MAX_ROUNDS_PER_THREAD:
            raise BookingError(f"This thread has reached the maximum of {MAX_ROUNDS_PER_THREAD} rounds")
        if new_start_at is None:
            raise BookingError("A new requested time is required")
        window = _validate_requested_slot(session, professor, new_start_at)
        _assert_max_per_day(session, professor, window, new_start_at)
        appointment.start_at = new_start_at
        appointment.end_at = new_start_at + timedelta(minutes=window.slot_minutes)
        if new_purpose is not None:
            cleaned = new_purpose.strip()
            if not cleaned:
                raise BookingError("Purpose is required")
            if len(cleaned) > PURPOSE_MAX_LENGTH:
                raise BookingError(f"Purpose must be {PURPOSE_MAX_LENGTH} characters or fewer")
            appointment.purpose = cleaned
        appointment.round += 1
        appointment.round_started_at = datetime.now(timezone.utc)
        appointment.status = AppointmentStatus.PENDING
        session.add(appointment)
        _log_event(session, appointment, actor.id, role, "requested_other_day", note)
        session.commit()
        session.refresh(appointment)
        faculty_user = session.get(User, professor.linked_user_id) if professor.linked_user_id else None
        if faculty_user:
            notify(session, faculty_user, appointment, "The student requested a different day.")

    elif action == "withdraw":
        if status not in (AppointmentStatus.PENDING, AppointmentStatus.RESCHEDULE_PROPOSED) or role not in ("student", "admin"):
            raise IllegalTransitionError("This request can no longer be withdrawn")
        appointment.status = AppointmentStatus.CANCELLED
        appointment.cancelled_at = datetime.now(timezone.utc)
        session.add(appointment)
        _log_event(session, appointment, actor.id, role, "withdrawn", note)
        session.commit()
        session.refresh(appointment)
        faculty_user = session.get(User, professor.linked_user_id) if professor.linked_user_id else None
        if faculty_user:
            notify(session, faculty_user, appointment, "The student withdrew their appointment request.")

    elif action == "cancel":
        if status != AppointmentStatus.CONFIRMED or role not in ("student", "faculty", "admin"):
            raise IllegalTransitionError("Only a confirmed appointment can be cancelled")
        now = datetime.now(timezone.utc)
        if appointment.start_at - now < timedelta(hours=CANCELLATION_CUTOFF_HOURS):
            raise BookingError(f"Cancellations must be made at least {CANCELLATION_CUTOFF_HOURS} hours in advance")
        appointment.status = AppointmentStatus.CANCELLED
        appointment.cancelled_at = now
        session.add(appointment)
        _log_event(session, appointment, actor.id, role, "cancelled", note)
        session.commit()
        session.refresh(appointment)
        other = _other_party(session, professor, appointment, actor.id)
        if other:
            notify(session, other, appointment, "An appointment was cancelled.")

    elif action == "mark_no_show":
        if status != AppointmentStatus.COMPLETED or role not in ("faculty", "admin"):
            raise IllegalTransitionError("Only a completed appointment can be marked no-show")
        if datetime.now(timezone.utc) - appointment.end_at > timedelta(hours=NO_SHOW_WINDOW_HOURS):
            raise BookingError(f"No-show can only be marked within {NO_SHOW_WINDOW_HOURS} hours of the appointment")
        appointment.status = AppointmentStatus.NO_SHOW
        session.add(appointment)
        _log_event(session, appointment, actor.id, role, "marked_no_show", note)
        session.commit()
        session.refresh(appointment)
        student = session.get(User, appointment.student_user_id)
        if student:
            notify(session, student, appointment, "You were marked as a no-show for an appointment.")

    else:
        raise BookingError(f"Unknown action: {action}")

    return appointment


def check_timetable_clash(session: Session, group_code: str, start_at: datetime, end_at: datetime) -> bool:
    """Non-blocking check: does this slot overlap a class in the student's
    own (published) timetable? Used to warn, not to prevent booking."""
    published = session.exec(
        select(TimetableVersion).where(TimetableVersion.is_published == True)  # noqa: E712
    ).first()
    if published is None:
        return False

    normalized = group_code.strip().upper().replace(" ", "")
    group = next(
        (
            g
            for g in session.exec(
                select(TimetableGroup).where(TimetableGroup.version_id == published.id)
            ).all()
            if g.code.strip().upper().replace(" ", "") == normalized
        ),
        None,
    )
    if group is None:
        return False

    local_start, local_end = to_campus_time(start_at), to_campus_time(end_at)
    weekday = local_start.weekday()
    start_t = local_start.time()
    end_t = local_end.time()

    entries = session.exec(
        select(TimetableEntry).where(
            TimetableEntry.version_id == published.id,
            TimetableEntry.group_code == group.code,
            TimetableEntry.weekday == weekday,
        )
    ).all()
    return any(entry.start_time < end_t and entry.end_time > start_t for entry in entries)
