from datetime import time

from sqlmodel import SQLModel


class GroupSummary(SQLModel):
    code: str
    alt_code: str | None
    branch_name: str
    sheet_name: str | None = None  # e.g. "3RD YEAR B": year and section, for grouping the picker


class EntryRead(SQLModel):
    weekday: int
    start_time: time
    end_time: time
    course_code: str
    course_name: str | None
    kind: str
    rooms: list[str]
    faculty: list[str]
    elective_slot_id: str | None


class GroupScheduleResponse(SQLModel):
    group: GroupSummary
    entries: list[EntryRead]


class UploadResponse(SQLModel):
    version_id: int
    warnings: list[str]
    groups_count: int
    entries_count: int
    diff: dict


class VersionRead(SQLModel):
    id: int
    label: str
    uploaded_at: str
    is_published: bool
    published_at: str | None


class ElectiveChoiceIn(SQLModel):
    course_code: str
