from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import func
from sqlalchemy.exc import SQLAlchemyError
from sqlmodel import Session, or_, select

from app.db.session import get_session
from app.models.campus import CalendarEvent
from app.models.user import User
from app.routers.auth import get_current_user, require_admin
from app.schemas.campus import (
    CalendarEventCreate,
    CalendarEventPage,
    CalendarEventRead,
    CalendarEventUpdate,
    EventCategory,
)

router = APIRouter(prefix="/calendar/events", tags=["calendar"])


def _filtered(start: date | None, end: date | None, category: str | None, search: str | None):
    """Events overlapping [start, end] (both optional, inclusive)."""
    query = select(CalendarEvent)
    if start:
        query = query.where(CalendarEvent.end_date >= start)
    if end:
        query = query.where(CalendarEvent.start_date <= end)
    if category:
        query = query.where(CalendarEvent.category == category)
    if search:
        pattern = f"%{search}%"
        query = query.where(or_(CalendarEvent.title.ilike(pattern), CalendarEvent.description.ilike(pattern)))
    return query.order_by(CalendarEvent.start_date, CalendarEvent.id)


@router.get("", response_model=CalendarEventPage)
def list_events(
    start: date | None = None,
    end: date | None = None,
    category: EventCategory | None = None,
    search: str | None = Query(default=None, max_length=100),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    session: Session = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    query = _filtered(start, end, category, search)
    try:
        total = session.exec(select(func.count()).select_from(query.subquery())).one()
        items = session.exec(query.offset(offset).limit(limit)).all()
    except SQLAlchemyError:
        raise HTTPException(status_code=500, detail="Could not retrieve events")
    return CalendarEventPage(items=items, total=total, limit=limit, offset=offset)


def _ics_text(value: str) -> str:
    return value.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")


def _fold(line: str) -> str:
    # shortcut: folds by characters, not octets - fine for ASCII titles; switch to byte-aware folding if non-ASCII event text appears.
    return "\r\n ".join(line[i : i + 73] for i in range(0, len(line), 73)) or line


def events_to_ics(events: list[CalendarEvent]) -> str:
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Thapar University student app//Academic Calendar//EN", "CALSCALE:GREGORIAN"]
    for event in events:
        lines += [
            "BEGIN:VEVENT",
            f"UID:calendar-event-{event.id}@thapar-student-app",
            f"DTSTAMP:{stamp}",
            f"DTSTART;VALUE=DATE:{event.start_date:%Y%m%d}",
            # DTEND is exclusive for all-day events.
            f"DTEND;VALUE=DATE:{event.end_date + timedelta(days=1):%Y%m%d}",
            f"SUMMARY:{_ics_text(event.title)}",
            f"CATEGORIES:{event.category.upper()}",
        ]
        if event.description:
            lines.append(f"DESCRIPTION:{_ics_text(event.description)}")
        lines.append("END:VEVENT")
    lines.append("END:VCALENDAR")
    return "\r\n".join(_fold(line) for line in lines) + "\r\n"


@router.get("/export.ics")
def export_ics(
    start: date | None = None,
    end: date | None = None,
    category: EventCategory | None = None,
    session: Session = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    events = session.exec(_filtered(start, end, category, None)).all()
    return Response(
        content=events_to_ics(events),
        media_type="text/calendar; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="academic-calendar.ics"'},
    )


@router.post("", response_model=CalendarEventRead, status_code=201)
def create_event(
    payload: CalendarEventCreate,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    event = CalendarEvent(**payload.model_dump())
    try:
        session.add(event)
        session.commit()
        session.refresh(event)
    except SQLAlchemyError:
        session.rollback()
        raise HTTPException(status_code=500, detail="Could not create event")
    return event


@router.patch("/{event_id}", response_model=CalendarEventRead)
def update_event(
    event_id: int,
    payload: CalendarEventUpdate,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    event = session.get(CalendarEvent, event_id)
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(event, field, value)
    if event.end_date < event.start_date:
        raise HTTPException(status_code=400, detail="end_date must be on or after start_date")
    try:
        session.add(event)
        session.commit()
        session.refresh(event)
    except SQLAlchemyError:
        session.rollback()
        raise HTTPException(status_code=500, detail="Could not update event")
    return event


@router.delete("/{event_id}")
def delete_event(
    event_id: int,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    event = session.get(CalendarEvent, event_id)
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    session.delete(event)
    session.commit()
    return {"message": "Event deleted", "id": event_id}
