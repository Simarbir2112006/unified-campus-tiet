"""Prints the timetable parser's judgment calls as CSV (docs/TIMETABLE_REVIEW.csv):

    docker compose exec -T backend python -m seed.timetable_review > docs/TIMETABLE_REVIEW.csv

Rows: lectures followed by faculty initials alone, sessions longer than two
periods, and multi-option (elective) cells continued by a LAB marker. Flip
LECTURE_INITIALS_EXTEND in app/services/timetable_parser.py to change the first
rule, then re-run this and re-import the workbook.
"""

import csv
import sys
from pathlib import Path

from app.services.timetable_parser import parse_workbook

WORKBOOK = Path(__file__).resolve().parents[1] / "data" / "timetable" / "TIME TABLE JULYTODEC2026.xlsx"
DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]
CASE_ORDER = {"initials_after_lecture": 0, "long_session": 1, "elective_lab": 2}


def main(path: Path = WORKBOOK) -> None:
    result = parse_workbook(path)
    rows = sorted(
        result.review,
        key=lambda r: (CASE_ORDER[r.case], r.entry.group_code, r.entry.weekday, r.entry.start_time, r.entry.course_code),
    )
    out = csv.writer(sys.stdout, lineterminator="\n")
    out.writerow(["case", "group", "day", "start", "end", "course", "parser_decision", "cell_text", "next_cells_seen"])
    for r in rows:
        e = r.entry
        out.writerow([r.case, e.group_code, DAY_NAMES[e.weekday], e.start_time.strftime("%H:%M"),
                      e.end_time.strftime("%H:%M"), e.course_code, r.decision, r.cell_text, r.continuation_text])


if __name__ == "__main__":
    main()
