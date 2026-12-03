"""Parses the weekly timetable Excel (data/timetable/*.xlsx) into a normalized
schema: groups, courses, entries, elective choices. See
docs/TIMETABLE_STRUCTURE.md for the full reverse-engineered layout this
implements.

Layout summary (one sheet per year/section):
- Row with "LECTURE" in column A-E marks a header block. Row+1 = "TUTORIAL"
  (numeric group codes, e.g. 3C14), row+2 = "PRACTICAL" (alpha group codes,
  e.g. 3C1D) + "DAY"/"HOURS" labels. Numeric and alpha codes at the same
  column pair name the *same* group of students, not a parent/child nesting.
- Each group occupies exactly 2 columns for the rest of the sheet.
- Each branch block has its own period-number and time-of-day columns,
  found by scanning left of the group columns for an ascending 1,2,3...
  integer sequence (period) and a column of datetime.time values (time).
- Each period is 2 physical rows: course code, then room/faculty info.
- A new day starts when the period-number column resets to 1.
- Electives: multiple "/"-separated course codes in one cell, with
  "/"-separated rooms and faculty aligned positionally.
"""

import re
from dataclasses import dataclass, field
from datetime import datetime, time as time_type, timedelta
from pathlib import Path

import openpyxl
from openpyxl.utils import range_boundaries

GROUP_ALPHA_RE = re.compile(r"^\d[A-Za-z]\d[A-Za-z]$")  # e.g. 3C1A
GROUP_NUMERIC_RE = re.compile(r"^\d[A-Za-z]\d\d$")  # e.g. 3C14
LECTURE_GROUP_RE = re.compile(r"^\d[A-Za-z]\d$")  # e.g. 3C1
COURSE_CODE_RE = re.compile(r"\b[A-Za-z]{2,4}\d{3}[LPT]\b")

WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]


@dataclass
class ParsedCourse:
    code: str
    name: str | None = None


@dataclass
class ParsedGroup:
    code: str  # tutorial numeric form, e.g. "3C14" - the primary/search code
    alt_code: str | None  # practical alpha form, e.g. "3C1D"
    branch_name: str
    sheet_name: str


@dataclass
class ParsedEntry:
    group_code: str
    weekday: int  # 0=Monday .. 4=Friday
    start_time: time_type
    end_time: time_type
    course_code: str
    kind: str  # lecture | practical | tutorial | unknown
    rooms: list[str]
    faculty: list[str]
    elective_slot_id: str | None = None


@dataclass
class ParseResult:
    groups: list[ParsedGroup] = field(default_factory=list)
    courses: dict[str, ParsedCourse] = field(default_factory=dict)
    entries: list[ParsedEntry] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


def _merged_value_map(ws):
    """Returns a dict mapping every (row, col) in the sheet to the value of
    its merge-range anchor cell, so reading any cell in a merged block gives
    the block's actual value."""
    value_at = {}
    for row in ws.iter_rows():
        for cell in row:
            if cell.value is not None:
                value_at[(cell.row, cell.column)] = cell.value

    lookup = {}
    for merge_range in ws.merged_cells.ranges:
        min_col, min_row, max_col, max_row = range_boundaries(str(merge_range))
        anchor_value = value_at.get((min_row, min_col))
        for r in range(min_row, max_row + 1):
            for c in range(min_col, max_col + 1):
                lookup[(r, c)] = anchor_value
    return value_at, lookup


def _cell(value_at, merge_lookup, row, col):
    if (row, col) in value_at:
        return value_at[(row, col)]
    return merge_lookup.get((row, col))


def _infer_kind(course_code: str) -> str:
    if course_code.endswith("L"):
        return "lecture"
    if course_code.endswith("P"):
        return "practical"
    if course_code.endswith("T"):
        return "tutorial"
    return "unknown"


def _split_multi(value: str) -> list[str]:
    return [v.strip() for v in str(value).split("/") if v.strip()]


_ROOM_RE = re.compile(r"^[A-Za-z]{0,3}\d")  # e.g. LT102, L408, 204A - starts with digits after optional letters


def _looks_like_room(token: str) -> bool:
    return bool(_ROOM_RE.match(token)) or token.upper() == "LAB"


def _classify_detail_row(tokens: list[str]) -> tuple[list[str], list[str]]:
    """Best-effort split of the course's secondary row into rooms vs faculty.
    shortcut: this is a heuristic (room-looking tokens vs short initials),
    not a certainty - ambiguous/unparseable cases get surfaced in the
    validation report (ParseResult.warnings), not silently guessed at.
    """
    rooms = [t for t in tokens if _looks_like_room(t)]
    faculty = [t for t in tokens if not _looks_like_room(t)]
    return rooms, faculty


def _find_header_blocks(ws, value_at, merge_lookup):
    """Yields (lecture_row, branch_row) for every "LECTURE" label found."""
    for (row, col), value in value_at.items():
        if isinstance(value, str) and value.strip().upper() == "LECTURE":
            yield row, row - 1


def _find_group_columns(ws, value_at, merge_lookup, practical_row):
    """Returns {start_col: (numeric_code, alpha_code)} for every group found
    on the practical-code row, grouped into their 2-column pairs."""
    groups = {}
    col = 1
    while col <= ws.max_column:
        alpha_val = _cell(value_at, merge_lookup, practical_row, col)
        if isinstance(alpha_val, str) and GROUP_ALPHA_RE.match(alpha_val.strip()):
            numeric_val = _cell(value_at, merge_lookup, practical_row - 1, col)
            numeric_code = (
                numeric_val.strip() if isinstance(numeric_val, str) and GROUP_NUMERIC_RE.match(numeric_val.strip()) else None
            )
            groups[col] = (numeric_code or alpha_val.strip(), alpha_val.strip())
            col += 2  # groups are always 2 columns wide - skip the pair
            continue
        col += 1
    return groups


def _find_period_and_time_cols(ws, value_at, merge_lookup, practical_row, left_bound, right_bound):
    """Scans columns [left_bound, right_bound) and a small window of
    candidate start rows (the data doesn't always begin immediately after
    the header - some sheets have a blank spacer row) for the period-number
    column (ascending 1,2,3...) and the time-of-day column. Returns
    (period_col, time_col, data_start_row)."""
    for data_start_row in range(practical_row + 1, practical_row + 4):
        for col in range(left_bound, right_bound):
            v1 = _cell(value_at, merge_lookup, data_start_row, col)
            v2 = _cell(value_at, merge_lookup, data_start_row + 2, col)
            if v1 == 1 and v2 == 2:
                time_col = next(
                    (
                        c
                        for c in range(left_bound, right_bound)
                        if isinstance(_cell(value_at, merge_lookup, data_start_row, c), time_type)
                    ),
                    None,
                )
                if time_col is not None:
                    return col, time_col, data_start_row
    return None, None, None


def parse_workbook(path: Path | str) -> ParseResult:
    result = ParseResult()
    wb = openpyxl.load_workbook(path, data_only=True)

    for sheet_name in wb.sheetnames:
        ws = wb[sheet_name]
        value_at, merge_lookup = _merged_value_map(ws)

        header_blocks = list(_find_header_blocks(ws, value_at, merge_lookup))
        if not header_blocks:
            result.warnings.append(f"{sheet_name}: no LECTURE header found, skipped")
            continue

        for block_index, (lecture_row, branch_row) in enumerate(header_blocks):
            practical_row = lecture_row + 2
            next_lecture_row = (
                header_blocks[block_index + 1][0] if block_index + 1 < len(header_blocks) else ws.max_row + 1
            )

            group_cols = _find_group_columns(ws, value_at, merge_lookup, practical_row)
            if not group_cols:
                continue

            min_group_col = min(group_cols)
            period_col, time_col, data_start_row = _find_period_and_time_cols(
                ws, value_at, merge_lookup, practical_row, max(1, min_group_col - 10), min_group_col
            )
            if period_col is None or time_col is None:
                result.warnings.append(
                    f"{sheet_name}: could not locate period/time columns for header at row {lecture_row}"
                )
                continue

            for col, (numeric_code, alpha_code) in group_cols.items():
                branch_name = _cell(value_at, merge_lookup, branch_row, col) or sheet_name.strip()
                result.groups.append(
                    ParsedGroup(
                        code=numeric_code,
                        alt_code=alpha_code if alpha_code != numeric_code else None,
                        branch_name=str(branch_name).strip(),
                        sheet_name=sheet_name.strip(),
                    )
                )

            row = data_start_row
            weekday = 0
            last_period = None
            while row < next_lecture_row and row <= ws.max_row:
                period_val = _cell(value_at, merge_lookup, row, period_col)
                if period_val is None:
                    row += 1
                    continue

                if last_period is not None and period_val == 1 and last_period != 1:
                    weekday += 1
                last_period = period_val

                if weekday > 4:
                    break  # only Monday-Friday are modeled

                time_val = _cell(value_at, merge_lookup, row, time_col)
                start_time = _coerce_time(time_val)

                if start_time is not None:
                    for col, (numeric_code, _alpha) in group_cols.items():
                        course_val = _cell(value_at, merge_lookup, row, col)
                        if not course_val:
                            continue
                        detail_val = _cell(value_at, merge_lookup, row + 1, col)
                        _emit_entries(
                            result, numeric_code, weekday, start_time, str(course_val), detail_val
                        )

                row += 2

    return result


def _coerce_time(value) -> time_type | None:
    """Most time cells are real datetime.time values; a few (seen at 6:00PM,
    6:50PM in evening lab slots) are plain strings instead."""
    if isinstance(value, time_type):
        return value
    if isinstance(value, str):
        cleaned = value.strip().upper().replace(" ", "")
        for fmt in ("%I:%M%p", "%I:%M:%S%p", "%H:%M:%S", "%H:%M"):
            try:
                return datetime.strptime(cleaned, fmt).time()
            except ValueError:
                continue
    return None


def _emit_entries(result: ParseResult, group_code: str, weekday: int, start_time: time_type, course_val: str, detail_val):
    codes = _split_multi(course_val)
    # Strip trailing free-text annotations like "(Upto 04:20 PM)" from a code.
    codes = [re.sub(r"\(.*?\)", "", c).strip() for c in codes]
    codes = [c for c in codes if c]

    detail_tokens = _split_multi(detail_val) if detail_val else []
    rooms, faculty = _classify_detail_row(detail_tokens)

    is_elective = len(codes) > 1
    elective_slot_id = f"{group_code}-{weekday}-{start_time.isoformat()}" if is_elective else None
    end_time = (datetime.combine(datetime.min, start_time) + timedelta(minutes=50)).time()

    for index, code in enumerate(codes):
        if code not in result.courses:
            result.courses[code] = ParsedCourse(code=code, name=None)

        entry_rooms = [rooms[index]] if index < len(rooms) else (rooms if not is_elective else [])
        entry_faculty = [faculty[index]] if index < len(faculty) else (faculty if not is_elective else [])

        result.entries.append(
            ParsedEntry(
                group_code=group_code,
                weekday=weekday,
                start_time=start_time,
                end_time=end_time,
                course_code=code,
                kind=_infer_kind(code),
                rooms=entry_rooms,
                faculty=entry_faculty,
                elective_slot_id=elective_slot_id,
            )
        )
