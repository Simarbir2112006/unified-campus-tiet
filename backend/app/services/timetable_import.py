from datetime import datetime, timezone

from sqlmodel import Session, select

from app.models.timetable import Course, TimetableEntry, TimetableGroup, TimetableVersion
from app.services.timetable_parser import parse_workbook


def import_version(session: Session, file_path: str, filename: str) -> TimetableVersion:
    """Parses the workbook and stores it as a new, unpublished version."""
    result = parse_workbook(file_path)

    version = TimetableVersion(label=filename, source_filename=filename)
    session.add(version)
    session.commit()
    session.refresh(version)

    seen_group_codes = set()
    for group in result.groups:
        if group.code in seen_group_codes:
            continue
        seen_group_codes.add(group.code)
        session.add(
            TimetableGroup(
                version_id=version.id,
                code=group.code,
                alt_code=group.alt_code,
                branch_name=group.branch_name,
                sheet_name=group.sheet_name,
            )
        )

    existing_course_codes = set(session.exec(select(Course.code)).all())
    for code in result.courses:
        if code not in existing_course_codes:
            session.add(Course(code=code, name=None))
            existing_course_codes.add(code)

    for entry in result.entries:
        session.add(
            TimetableEntry(
                version_id=version.id,
                group_code=entry.group_code,
                weekday=entry.weekday,
                start_time=entry.start_time,
                end_time=entry.end_time,
                course_code=entry.course_code,
                kind=entry.kind,
                rooms=entry.rooms,
                faculty=entry.faculty,
                elective_slot_id=entry.elective_slot_id,
            )
        )

    session.commit()
    version._warnings = result.warnings  # not persisted - returned to the caller for the upload response
    return version


def diff_against_published(session: Session, new_version_id: int) -> dict:
    published = session.exec(
        select(TimetableVersion).where(TimetableVersion.is_published == True)  # noqa: E712
    ).first()

    new_groups = set(
        session.exec(
            select(TimetableGroup.code).where(TimetableGroup.version_id == new_version_id)
        ).all()
    )
    new_entry_count = len(
        session.exec(
            select(TimetableEntry.id).where(TimetableEntry.version_id == new_version_id)
        ).all()
    )

    if published is None:
        return {
            "published_version_id": None,
            "groups_added": sorted(new_groups),
            "groups_removed": [],
            "new_entry_count": new_entry_count,
            "published_entry_count": 0,
        }

    old_groups = set(
        session.exec(
            select(TimetableGroup.code).where(TimetableGroup.version_id == published.id)
        ).all()
    )
    published_entry_count = len(
        session.exec(
            select(TimetableEntry.id).where(TimetableEntry.version_id == published.id)
        ).all()
    )

    return {
        "published_version_id": published.id,
        "groups_added": sorted(new_groups - old_groups),
        "groups_removed": sorted(old_groups - new_groups),
        "new_entry_count": new_entry_count,
        "published_entry_count": published_entry_count,
    }


def publish_version(session: Session, version_id: int) -> TimetableVersion:
    session.exec(select(TimetableVersion)).all()  # ensure session is fresh
    for v in session.exec(select(TimetableVersion).where(TimetableVersion.is_published == True)).all():  # noqa: E712
        v.is_published = False
        session.add(v)

    version = session.get(TimetableVersion, version_id)
    version.is_published = True
    version.published_at = datetime.now(timezone.utc)
    session.add(version)
    session.commit()
    session.refresh(version)
    return version
