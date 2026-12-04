from pathlib import Path

import pytest

from app.services.timetable_parser import parse_workbook

pytestmark = pytest.mark.slow  # each test parses the full 1.8 MB workbook

TIMETABLE_FILE = Path(__file__).resolve().parents[1] / "data" / "timetable" / "TIME TABLE JULYTODEC2026.xlsx"


def test_parses_real_workbook_and_finds_reference_group():
    result = parse_workbook(TIMETABLE_FILE)

    assert len(result.groups) > 400
    assert len(result.entries) > 10000

    group_3x14 = [g for g in result.groups if g.code == "3X14"]
    assert group_3x14
    assert group_3x14[0].alt_code == "3X1D"
    assert group_3x14[0].branch_name == "AI AND MACHINE LEARNING"

    entries_3x14 = [e for e in result.entries if e.group_code == "3X14"]
    assert entries_3x14
    assert all(0 <= e.weekday <= 4 for e in entries_3x14)

    # Only the PG sheet (confirmed in docs/TIMETABLE_STRUCTURE.md to use a
    # different layout) should fail to parse.
    assert len(result.warnings) == 1
    assert "PG TIME TABLE" in result.warnings[0]


def test_elective_slot_groups_parallel_choices_under_one_id():
    result = parse_workbook(TIMETABLE_FILE)

    electives = [e for e in result.entries if e.elective_slot_id]
    assert electives

    sample_slot_id = electives[0].elective_slot_id
    same_slot = [e for e in electives if e.elective_slot_id == sample_slot_id]
    assert len(same_slot) > 1
    assert len({e.course_code for e in same_slot}) == len(same_slot)  # all distinct choices


def test_practical_durations_come_from_the_workbook():
    result = parse_workbook(TIMETABLE_FILE)

    def minutes(e):
        return (e.end_time.hour * 60 + e.end_time.minute) - (e.start_time.hour * 60 + e.start_time.minute)

    practicals = [minutes(e) for e in result.entries if e.kind == "practical"]
    assert practicals.count(100) > 10 * practicals.count(50)
    assert max(minutes(e) for e in result.entries) <= 200  # longest: two back-to-back 2-slot batches
    assert not [e for e in result.entries if e.course_code.upper() == "LAB"]

    # Hand-decoded in docs/TIMETABLE_STRUCTURE.md: 3RD YEAR B, group 3C11, Monday.
    monday = {(e.course_code, e.start_time.strftime("%H:%M"), e.end_time.strftime("%H:%M")): e
              for e in result.entries if e.group_code == "3C11" and e.weekday == 0}
    assert monday[("UCS503P", "11:20", "13:00")].faculty == ["PRM-RA"]
    assert ("UCS534P", "15:30", "17:10") in monday  # elective practical option, LAB-continued
    assert ("UCS539L", "15:30", "16:20") in monday  # same slot, "(Upto 04:20 PM)"
    assert ("UCS539P", "17:10", "18:50") in monday
