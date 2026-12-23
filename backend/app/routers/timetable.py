import tempfile
from datetime import datetime, timezone
from pathlib import Path
from zipfile import BadZipFile

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from sqlmodel import Session, select

from app.db.session import get_session
from app.models.timetable import Course, ElectiveChoice, TimetableEntry, TimetableGroup, TimetableVersion
from app.models.user import User
from app.routers.auth import get_current_user, require_admin
from app.schemas.timetable import (
    ElectiveChoiceIn,
    EntryRead,
    GroupScheduleResponse,
    GroupSummary,
    UploadResponse,
    VersionRead,
)
from app.services.booking import to_campus_time
from app.services.timetable_import import diff_against_published, import_version, publish_version

router = APIRouter(prefix="/timetable", tags=["timetable"])


def _normalize_code(code: str) -> str:
    return code.strip().upper().replace(" ", "")


def _published_version(session: Session) -> TimetableVersion | None:
    return session.exec(
        select(TimetableVersion).where(TimetableVersion.is_published == True)  # noqa: E712
    ).first()


# Not async: parsing takes a while and would block every other request.
@router.post("/admin/upload", response_model=UploadResponse)
def upload_timetable(
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    if not file.filename.lower().endswith(".xlsx"):
        raise HTTPException(status_code=400, detail="File must be an .xlsx workbook")

    contents = file.file.read()
    with tempfile.NamedTemporaryFile(suffix=".xlsx", delete=False) as tmp:
        tmp.write(contents)
        tmp_path = tmp.name

    try:
        version = import_version(session, tmp_path, file.filename)
    except (BadZipFile, KeyError):  # not a zip, or a zip that is not a workbook
        raise HTTPException(status_code=400, detail="That file could not be read as an .xlsx workbook.")
    finally:
        Path(tmp_path).unlink(missing_ok=True)

    diff = diff_against_published(session, version.id)
    return UploadResponse(
        version_id=version.id,
        warnings=getattr(version, "_warnings", []),
        groups_count=len(
            session.exec(select(TimetableGroup.id).where(TimetableGroup.version_id == version.id)).all()
        ),
        entries_count=diff["new_entry_count"],
        diff=diff,
    )


@router.get("/admin/versions", response_model=list[VersionRead])
def list_versions(session: Session = Depends(get_session), _admin: User = Depends(require_admin)):
    versions = session.exec(select(TimetableVersion).order_by(TimetableVersion.uploaded_at.desc())).all()
    return [
        VersionRead(
            id=v.id,
            label=v.label,
            uploaded_at=v.uploaded_at.isoformat(),
            is_published=v.is_published,
            published_at=v.published_at.isoformat() if v.published_at else None,
        )
        for v in versions
    ]


@router.post("/admin/versions/{version_id}/publish", response_model=VersionRead)
def publish(version_id: int, session: Session = Depends(get_session), _admin: User = Depends(require_admin)):
    version = session.get(TimetableVersion, version_id)
    if version is None:
        raise HTTPException(status_code=404, detail="Version not found")

    version = publish_version(session, version_id)
    return VersionRead(
        id=version.id,
        label=version.label,
        uploaded_at=version.uploaded_at.isoformat(),
        is_published=version.is_published,
        published_at=version.published_at.isoformat() if version.published_at else None,
    )


@router.get("/groups", response_model=list[GroupSummary])
def search_groups(
    search: str = "",
    year: int | None = Query(default=None, ge=1, le=9),
    session: Session = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    published = _published_version(session)
    if published is None:
        return []

    query = select(TimetableGroup).where(TimetableGroup.version_id == published.id)
    groups = session.exec(query).all()

    # A group code's first digit is its year: 3X14 is third year (checked on every sheet).
    if year is not None:
        groups = [g for g in groups if g.code.startswith(str(year))]
    if search:
        needle = _normalize_code(search)
        groups = [g for g in groups if needle in _normalize_code(g.code)]

    # One year has at most ~140 groups, so a year's full list fits under the cap.
    return [
        GroupSummary(code=g.code, alt_code=g.alt_code, branch_name=g.branch_name, sheet_name=g.sheet_name)
        for g in sorted(groups, key=lambda g: g.code)[:200]
    ]


def _entries_for_group(session: Session, version_id: int, code: str) -> list[TimetableEntry]:
    return session.exec(
        select(TimetableEntry)
        .where(TimetableEntry.version_id == version_id, TimetableEntry.group_code == code)
        .order_by(TimetableEntry.weekday, TimetableEntry.start_time)
    ).all()


def _to_entry_read(session: Session, entry: TimetableEntry) -> EntryRead:
    course = session.exec(select(Course).where(Course.code == entry.course_code)).first()
    return EntryRead(
        weekday=entry.weekday,
        start_time=entry.start_time,
        end_time=entry.end_time,
        course_code=entry.course_code,
        course_name=course.name if course else None,
        kind=entry.kind,
        rooms=entry.rooms,
        faculty=entry.faculty,
        elective_slot_id=entry.elective_slot_id,
    )


@router.get("/groups/{code}", response_model=GroupScheduleResponse)
def get_group_schedule(
    code: str,
    session: Session = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    published = _published_version(session)
    if published is None:
        raise HTTPException(status_code=404, detail="No published timetable yet")

    needle = _normalize_code(code)
    group = next(
        (
            g
            for g in session.exec(
                select(TimetableGroup).where(TimetableGroup.version_id == published.id)
            ).all()
            if _normalize_code(g.code) == needle
        ),
        None,
    )
    if group is None:
        raise HTTPException(status_code=404, detail="Group not found")

    entries = _entries_for_group(session, published.id, group.code)
    return GroupScheduleResponse(
        group=GroupSummary(code=group.code, alt_code=group.alt_code, branch_name=group.branch_name),
        entries=[_to_entry_read(session, e) for e in entries],
    )


@router.get("/groups/{code}/today", response_model=list[EntryRead])
def get_today_schedule(
    code: str,
    session: Session = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    full = get_group_schedule(code, session, _user)
    today_weekday = to_campus_time(datetime.now(timezone.utc)).weekday()  # 0=Monday
    if today_weekday > 4:
        return []
    return [e for e in full.entries if e.weekday == today_weekday]


@router.get("/groups/{code}/elective-choices")
def get_my_elective_choices(
    code: str,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    published = _published_version(session)
    if published is None:
        return {}

    choices = session.exec(
        select(ElectiveChoice).where(
            ElectiveChoice.user_id == user.id,
            ElectiveChoice.version_id == published.id,
            ElectiveChoice.group_code == _normalize_code(code),
        )
    ).all()
    return {c.elective_slot_id: c.course_code for c in choices}


@router.post("/groups/{code}/electives/{slot_id}")
def choose_elective(
    code: str,
    slot_id: str,
    payload: ElectiveChoiceIn,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    published = _published_version(session)
    if published is None:
        raise HTTPException(status_code=404, detail="No published timetable yet")

    valid_option = session.exec(
        select(TimetableEntry).where(
            TimetableEntry.version_id == published.id,
            TimetableEntry.elective_slot_id == slot_id,
            TimetableEntry.course_code == payload.course_code,
        )
    ).first()
    if valid_option is None:
        raise HTTPException(status_code=400, detail="That course is not a valid choice for this elective slot")

    existing = session.exec(
        select(ElectiveChoice).where(
            ElectiveChoice.user_id == user.id,
            ElectiveChoice.version_id == published.id,
            ElectiveChoice.elective_slot_id == slot_id,
        )
    ).first()

    if existing:
        existing.course_code = payload.course_code
        session.add(existing)
    else:
        session.add(
            ElectiveChoice(
                user_id=user.id,
                version_id=published.id,
                group_code=_normalize_code(code),
                elective_slot_id=slot_id,
                course_code=payload.course_code,
            )
        )
    session.commit()
    return {"message": "Elective choice saved", "slot_id": slot_id, "course_code": payload.course_code}
