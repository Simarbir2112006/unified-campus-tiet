"""Session durations, on a small generated workbook laid out like the real one
(the full workbook is covered by the slow tests)."""

from datetime import time

import openpyxl
import pytest

from app.services.timetable_parser import parse_workbook

MONDAY = [  # (course row, detail row) per period, 8:00 onwards in 50-minute steps
    ("UCS503L", "LT102"),  # 08:00 lecture, one slot
    ("UCS503P", "SE1(L104)"),  # 08:50 practical ...
    ("LAB", "PRM-RA"),  # ... continued by the LAB marker, faculty below it
    ("UES102P", "WS101"),  # 10:30 practical ...
    ("PKC", None),  # ... continued by the faculty initials alone
    ("UCS534P/UCS539L(Upto 01:00 PM)", "L408/LT102"),  # 12:10 elective
    ("LAB", "MAN/ROS"),  # practical option continues; the lecture stops at 13:00
    ("CAPSTONE PROJECT", None),  # 13:50 vertical merge over two periods
    (None, None),
]


@pytest.fixture()
def workbook(tmp_path):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "3RD YEAR B"
    ws["E1"] = "COMPUTER ENGG"
    ws["A2"], ws["E2"] = "LECTURE", "3C1"
    ws["A3"], ws["E3"] = "TUTORIAL", "3C11"
    ws["A4"], ws["E4"] = "PRACTICAL", "3C1A"
    for index, (course, detail) in enumerate(MONDAY):
        row = 5 + 2 * index
        minutes = 8 * 60 + 50 * index
        ws.cell(row, 2, index + 1)
        ws.cell(row, 4, time(minutes // 60, minutes % 60))
        if course:
            ws.cell(row, 5, course)
        if detail:
            ws.cell(row + 1, 5, detail)
    capstone_row = 5 + 2 * 7
    ws.merge_cells(start_row=capstone_row, start_column=5, end_row=capstone_row + 3, end_column=6)
    path = tmp_path / "timetable.xlsx"
    wb.save(path)
    return path


def test_sessions_take_their_duration_from_the_workbook(workbook):
    result = parse_workbook(workbook)
    got = {
        e.course_code: (e.start_time.strftime("%H:%M"), e.end_time.strftime("%H:%M"), e.rooms, e.faculty)
        for e in result.entries
    }

    assert got == {
        "UCS503L": ("08:00", "08:50", ["LT102"], []),
        "UCS503P": ("08:50", "10:30", ["SE1(L104)"], ["PRM-RA"]),
        "UES102P": ("10:30", "12:10", ["WS101"], ["PKC"]),
        "UCS534P": ("12:10", "13:50", ["L408"], ["MAN"]),
        "UCS539L": ("12:10", "13:00", ["LT102"], ["ROS"]),
        "CAPSTONE PROJECT": ("13:50", "15:30", [], []),
    }
    assert result.warnings == []


def test_continuation_cells_are_not_courses(workbook):
    codes = {e.course_code for e in parse_workbook(workbook).entries}
    assert not codes & {"LAB", "PKC", "PRM-RA", "MAN/ROS"}
