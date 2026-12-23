from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session, select

from app.db.session import get_session
from app.models.booking import (
    Appointment,
    AppointmentEvent,
    AppointmentProposal,
    AppointmentStatus,
    AvailabilityBlackout,
    AvailabilityWindow,
    Notification,
)
from app.models.professor import Professor
from app.models.user import User
from app.routers.auth import get_current_user, rate_limited_user, require_admin
from app.routers.professors import get_own_professor
from app.schemas.booking import (
    AcceptProposalRequest,
    AppointmentCreate,
    AppointmentDetailRead,
    AppointmentEventRead,
    AppointmentProposalRead,
    AppointmentRead,
    AvailabilityBlackoutCreate,
    AvailabilityBlackoutRead,
    AvailabilityWindowCreate,
    AvailabilityWindowRead,
    CancelRequest,
    ClashCheckResponse,
    ConfirmRequest,
    DeclineRequest,
    NotificationRead,
    ProposeRequest,
    RequestOtherDayRequest,
    WithdrawRequest,
)
from app.services.booking import (
    BookingError,
    IllegalTransitionError,
    available_slots,
    check_timetable_clash,
    to_campus_time,
    create_appointment,
    expire_if_due,
    is_bookable,
    transition_appointment,
)

router = APIRouter(tags=["booking"])


def _is_admin_or_own_professor(user: User, professor: Professor) -> bool:
    return user.role == "admin" or professor.linked_user_id == user.id


def _get_professor_or_404(session: Session, professor_id: int) -> Professor:
    professor = session.get(Professor, professor_id)
    if professor is None:
        raise HTTPException(status_code=404, detail="Professor not found")
    return professor


def _to_read(session: Session, appointment: Appointment) -> AppointmentRead:
    professor = session.get(Professor, appointment.professor_id)
    student = session.get(User, appointment.student_user_id)
    return AppointmentRead(
        id=appointment.id,
        professor_id=appointment.professor_id,
        professor_name=professor.name if professor else None,
        student_user_id=appointment.student_user_id,
        student_name=student.full_name if student else None,
        start_at=appointment.start_at,
        end_at=appointment.end_at,
        purpose=appointment.purpose,
        status=appointment.status.value,
        round=appointment.round,
        created_at=appointment.created_at,
    )


def _get_appointment_or_404(session: Session, appointment_id: int) -> Appointment:
    appointment = session.get(Appointment, appointment_id)
    if appointment is None:
        raise HTTPException(status_code=404, detail="Appointment not found")
    return appointment


def _assert_thread_party(session: Session, appointment: Appointment, user: User) -> Professor:
    professor = session.get(Professor, appointment.professor_id)
    if user.role == "admin":
        return professor
    if appointment.student_user_id == user.id:
        return professor
    if professor and professor.linked_user_id == user.id:
        return professor
    raise HTTPException(status_code=403, detail="Not authorized to view this appointment")


# --- availability management (admin, or the professor managing their own) ---


@router.get("/professors/{professor_id}/availability/windows", response_model=list[AvailabilityWindowRead])
def list_windows(
    professor_id: int,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    professor = _get_professor_or_404(session, professor_id)
    if not _is_admin_or_own_professor(user, professor):
        raise HTTPException(status_code=403, detail="Not authorized to manage this professor's availability")
    return session.exec(
        select(AvailabilityWindow).where(AvailabilityWindow.professor_id == professor_id)
    ).all()


@router.post("/professors/{professor_id}/availability/windows", response_model=AvailabilityWindowRead)
def create_window(
    professor_id: int,
    payload: AvailabilityWindowCreate,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    professor = _get_professor_or_404(session, professor_id)
    if not _is_admin_or_own_professor(user, professor):
        raise HTTPException(status_code=403, detail="Not authorized to manage this professor's availability")
    window = AvailabilityWindow(professor_id=professor_id, **payload.model_dump())
    session.add(window)
    session.commit()
    session.refresh(window)
    return window


@router.delete("/professors/{professor_id}/availability/windows/{window_id}")
def delete_window(
    professor_id: int,
    window_id: int,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    professor = _get_professor_or_404(session, professor_id)
    if not _is_admin_or_own_professor(user, professor):
        raise HTTPException(status_code=403, detail="Not authorized to manage this professor's availability")
    window = session.get(AvailabilityWindow, window_id)
    if window is None or window.professor_id != professor_id:
        raise HTTPException(status_code=404, detail="Window not found")
    session.delete(window)
    session.commit()
    return {"message": "Deleted"}


@router.get("/professors/{professor_id}/availability/blackouts", response_model=list[AvailabilityBlackoutRead])
def list_blackouts(
    professor_id: int,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    professor = _get_professor_or_404(session, professor_id)
    if not _is_admin_or_own_professor(user, professor):
        raise HTTPException(status_code=403, detail="Not authorized to manage this professor's availability")
    return session.exec(
        select(AvailabilityBlackout).where(AvailabilityBlackout.professor_id == professor_id)
    ).all()


@router.post("/professors/{professor_id}/availability/blackouts", response_model=AvailabilityBlackoutRead)
def create_blackout(
    professor_id: int,
    payload: AvailabilityBlackoutCreate,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    professor = _get_professor_or_404(session, professor_id)
    if not _is_admin_or_own_professor(user, professor):
        raise HTTPException(status_code=403, detail="Not authorized to manage this professor's availability")
    blackout = AvailabilityBlackout(professor_id=professor_id, **payload.model_dump())
    session.add(blackout)
    session.commit()
    session.refresh(blackout)
    return blackout


@router.delete("/professors/{professor_id}/availability/blackouts/{blackout_id}")
def delete_blackout(
    professor_id: int,
    blackout_id: int,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    professor = _get_professor_or_404(session, professor_id)
    if not _is_admin_or_own_professor(user, professor):
        raise HTTPException(status_code=403, detail="Not authorized to manage this professor's availability")
    blackout = session.get(AvailabilityBlackout, blackout_id)
    if blackout is None or blackout.professor_id != professor_id:
        raise HTTPException(status_code=404, detail="Blackout not found")
    session.delete(blackout)
    session.commit()
    return {"message": "Deleted"}


@router.patch("/professors/{professor_id}/auto-confirm")
def set_auto_confirm(
    professor_id: int,
    enabled: bool,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    professor = _get_professor_or_404(session, professor_id)
    if not _is_admin_or_own_professor(user, professor):
        raise HTTPException(status_code=403, detail="Not authorized to manage this professor")
    professor.auto_confirm_bookings = enabled
    session.add(professor)
    session.commit()
    return {"auto_confirm_bookings": professor.auto_confirm_bookings}


# --- student-facing: slots, clash check, booking, own appointments ---


@router.get("/professors/{professor_id}/bookable")
def professor_bookable(
    professor_id: int,
    session: Session = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    professor = _get_professor_or_404(session, professor_id)
    return {"bookable": is_bookable(session, professor)}


@router.get("/professors/{professor_id}/available-slots", response_model=list[datetime])
def get_available_slots(
    professor_id: int,
    session: Session = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    _get_professor_or_404(session, professor_id)
    return available_slots(session, professor_id)


@router.get("/bookings/clash-check", response_model=ClashCheckResponse)
def clash_check(
    professor_id: int,
    start_at: datetime,
    group_code: str = Query(...),
    session: Session = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    window = session.exec(
        select(AvailabilityWindow).where(
            AvailabilityWindow.professor_id == professor_id,
            AvailabilityWindow.weekday == to_campus_time(start_at).weekday(),
        )
    ).first()
    slot_minutes = window.slot_minutes if window else 50
    end_at = start_at + timedelta(minutes=slot_minutes)
    return ClashCheckResponse(clash=check_timetable_clash(session, group_code, start_at, end_at))


@router.post("/bookings", response_model=AppointmentRead, status_code=201)
def book_appointment(
    payload: AppointmentCreate,
    session: Session = Depends(get_session),
    user: User = Depends(rate_limited_user),
):
    professor = _get_professor_or_404(session, payload.professor_id)
    try:
        appointment = create_appointment(
            session, professor, user, payload.start_at, payload.purpose, payload.group_code
        )
    except BookingError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return _to_read(session, appointment)


@router.get("/bookings/mine", response_model=list[AppointmentRead])
def my_appointments(
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    appointments = session.exec(
        select(Appointment)
        .where(Appointment.student_user_id == user.id)
        .order_by(Appointment.start_at.desc())
    ).all()
    appointments = [expire_if_due(session, a) for a in appointments]
    return [_to_read(session, a) for a in appointments]


def _transition_or_error(session, appointment, actor, action, **kwargs) -> Appointment:
    try:
        return transition_appointment(session, appointment, actor, action, **kwargs)
    except IllegalTransitionError as e:
        raise HTTPException(status_code=409, detail=str(e))
    except BookingError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/bookings/{appointment_id}/withdraw", response_model=AppointmentRead)
def withdraw_appointment(
    appointment_id: int,
    payload: WithdrawRequest,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    appointment = _get_appointment_or_404(session, appointment_id)
    appointment = _transition_or_error(session, appointment, user, "withdraw", note=payload.note)
    return _to_read(session, appointment)


@router.post("/bookings/{appointment_id}/cancel", response_model=AppointmentRead)
def cancel_appointment_route(
    appointment_id: int,
    payload: CancelRequest = CancelRequest(),
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    appointment = _get_appointment_or_404(session, appointment_id)
    appointment = _transition_or_error(session, appointment, user, "cancel", note=payload.note)
    return _to_read(session, appointment)


# --- faculty-facing: requests inbox, negotiation actions ---


@router.get("/bookings/requests", response_model=list[AppointmentRead])
def my_requests(
    session: Session = Depends(get_session),
    professor: Professor = Depends(get_own_professor),
):
    appointments = session.exec(
        select(Appointment)
        .where(Appointment.professor_id == professor.id)
        .order_by(Appointment.start_at.desc())
    ).all()
    appointments = [expire_if_due(session, a) for a in appointments]
    return [_to_read(session, a) for a in appointments]


@router.post("/bookings/{appointment_id}/confirm", response_model=AppointmentRead)
def confirm_appointment(
    appointment_id: int,
    payload: ConfirmRequest = ConfirmRequest(),
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    appointment = _get_appointment_or_404(session, appointment_id)
    appointment = _transition_or_error(session, appointment, user, "confirm", note=payload.note)
    return _to_read(session, appointment)


@router.post("/bookings/{appointment_id}/decline", response_model=AppointmentRead)
def decline_appointment(
    appointment_id: int,
    payload: DeclineRequest = DeclineRequest(),
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    appointment = _get_appointment_or_404(session, appointment_id)
    appointment = _transition_or_error(session, appointment, user, "decline", note=payload.note)
    return _to_read(session, appointment)


@router.post("/bookings/{appointment_id}/propose", response_model=AppointmentRead)
def propose_reschedule(
    appointment_id: int,
    payload: ProposeRequest,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    appointment = _get_appointment_or_404(session, appointment_id)
    appointment = _transition_or_error(
        session, appointment, user, "propose", note=payload.note, proposed_slots=payload.slots
    )
    return _to_read(session, appointment)


@router.post("/bookings/{appointment_id}/accept-proposal", response_model=AppointmentRead)
def accept_proposal(
    appointment_id: int,
    payload: AcceptProposalRequest,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    appointment = _get_appointment_or_404(session, appointment_id)
    appointment = _transition_or_error(
        session, appointment, user, "accept_proposal", chosen_slot=payload.start_at
    )
    return _to_read(session, appointment)


@router.post("/bookings/{appointment_id}/request-other-day", response_model=AppointmentRead)
def request_other_day(
    appointment_id: int,
    payload: RequestOtherDayRequest,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    appointment = _get_appointment_or_404(session, appointment_id)
    appointment = _transition_or_error(
        session,
        appointment,
        user,
        "request_other_day",
        new_start_at=payload.start_at,
        new_purpose=payload.purpose,
    )
    return _to_read(session, appointment)


@router.post("/bookings/{appointment_id}/mark-no-show", response_model=AppointmentRead)
def mark_no_show(
    appointment_id: int,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    appointment = _get_appointment_or_404(session, appointment_id)
    appointment = _transition_or_error(session, appointment, user, "mark_no_show")
    return _to_read(session, appointment)


# --- admin overview ---


@router.get("/bookings/admin", response_model=list[AppointmentRead])
def admin_all_appointments(
    status: AppointmentStatus | None = Query(default=None),
    professor_id: int | None = Query(default=None),
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    query = select(Appointment)
    if status:
        query = query.where(Appointment.status == status)
    if professor_id:
        query = query.where(Appointment.professor_id == professor_id)
    appointments = session.exec(query.order_by(Appointment.start_at.desc())).all()
    return [_to_read(session, a) for a in appointments]


# Registered after /bookings/requests and /bookings/admin on purpose - as a
# single dynamic segment it would otherwise shadow those static GET routes
# (FastAPI/Starlette match path patterns in registration order, then do type
# conversion; "requests"/"admin" would match {appointment_id}:int first and
# 422 before ever reaching the real handler below).
@router.get("/bookings/{appointment_id}", response_model=AppointmentDetailRead)
def get_appointment_detail(
    appointment_id: int,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    appointment = _get_appointment_or_404(session, appointment_id)
    _assert_thread_party(session, appointment, user)
    appointment = expire_if_due(session, appointment)

    proposals = session.exec(
        select(AppointmentProposal)
        .where(AppointmentProposal.appointment_id == appointment.id)
        .order_by(AppointmentProposal.round, AppointmentProposal.start_at)
    ).all()
    events = session.exec(
        select(AppointmentEvent)
        .where(AppointmentEvent.appointment_id == appointment.id)
        .order_by(AppointmentEvent.created_at)
    ).all()

    base = _to_read(session, appointment)
    return AppointmentDetailRead(
        **base.model_dump(),
        proposals=[AppointmentProposalRead(**p.model_dump()) for p in proposals],
        events=[AppointmentEventRead(**e.model_dump()) for e in events],
    )


# --- notifications ---


@router.get("/notifications/mine", response_model=list[NotificationRead])
def my_notifications(
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    return session.exec(
        select(Notification)
        .where(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc())
    ).all()


@router.post("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: int,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    notification = session.get(Notification, notification_id)
    if notification is None or notification.user_id != user.id:
        raise HTTPException(status_code=404, detail="Notification not found")
    if notification.read_at is None:
        notification.read_at = datetime.now(notification.created_at.tzinfo)
        session.add(notification)
        session.commit()
    return {"message": "ok"}


@router.post("/notifications/read-all")
def mark_all_notifications_read(
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    unread = session.exec(
        select(Notification).where(Notification.user_id == user.id, Notification.read_at.is_(None))
    ).all()
    now = datetime.now(timezone.utc)
    for notification in unread:
        notification.read_at = now
        session.add(notification)
    if unread:
        session.commit()
    return {"message": "ok", "count": len(unread)}
