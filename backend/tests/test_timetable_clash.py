from datetime import datetime, time, timezone

import pytest
from sqlmodel import Session, delete, select

from app.db.session import engine
from app.models.timetable import TimetableEntry, TimetableGroup, TimetableVersion
from app.services.booking import CAMPUS_TZ, check_timetable_clash

MONDAY = datetime(2026, 12, 7)


@pytest.fixture()
def practical_timetable():
    """A published version whose group has one 2-slot practical, Monday 11:20-13:00.
    Any version published before is unpublished for the test and restored after."""
    with Session(engine) as session:
        previously = session.exec(select(TimetableVersion).where(TimetableVersion.is_published == True)).all()  # noqa: E712
        previous_ids = [v.id for v in previously]
        for v in previously:
            v.is_published = False
            session.add(v)
        version = TimetableVersion(label="clash test", source_filename="clash.xlsx", is_published=True)
        session.add(version)
        session.commit()
        session.add(TimetableGroup(version_id=version.id, code="9Z99", branch_name="Test", sheet_name="TEST"))
        session.add(TimetableEntry(version_id=version.id, group_code="9Z99", weekday=0, start_time=time(11, 20),
                                   end_time=time(13, 0), course_code="UCS503P", kind="practical"))
        session.commit()
        version_id = version.id

    yield "9Z99"

    with Session(engine) as session:
        session.exec(delete(TimetableEntry).where(TimetableEntry.version_id == version_id))
        session.exec(delete(TimetableGroup).where(TimetableGroup.version_id == version_id))
        session.exec(delete(TimetableVersion).where(TimetableVersion.id == version_id))
        for v in session.exec(select(TimetableVersion).where(TimetableVersion.id.in_(previous_ids))).all():
            v.is_published = True
            session.add(v)
        session.commit()


@pytest.mark.parametrize(
    ("start", "end", "clash"),
    [
        (time(11, 30), time(11, 45), True),  # first slot
        (time(12, 30), time(12, 45), True),  # second slot: only seen if the entry spans 100 minutes
        (time(12, 50), time(13, 5), True),  # straddles the end
        (time(13, 0), time(13, 15), False),  # starts exactly when the lab ends
        (time(11, 0), time(11, 20), False),  # ends exactly when the lab starts
    ],
)
def test_clash_warning_sees_both_slots_of_a_practical(practical_timetable, start, end, clash):
    with Session(engine) as session:
        result = check_timetable_clash(
            session, practical_timetable, datetime.combine(MONDAY, start, tzinfo=CAMPUS_TZ), datetime.combine(MONDAY, end, tzinfo=CAMPUS_TZ)
        )
    assert result is clash


def test_clash_uses_ist_wall_clock_for_utc_instants(practical_timetable):
    # 12:30-12:45 IST sent as a UTC instant (07:00-07:15Z) still hits the 11:20-13:00 lab.
    with Session(engine) as session:
        clash = check_timetable_clash(session, practical_timetable, datetime(2026, 12, 7, 7, 0, tzinfo=timezone.utc),
                                      datetime(2026, 12, 7, 7, 15, tzinfo=timezone.utc))
        # 11:30 UTC would be 17:00 IST: no class then.
        no_clash = check_timetable_clash(session, practical_timetable, datetime(2026, 12, 7, 11, 30, tzinfo=timezone.utc),
                                         datetime(2026, 12, 7, 11, 45, tzinfo=timezone.utc))
    assert clash is True and no_clash is False
