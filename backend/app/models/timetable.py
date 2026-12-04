from datetime import datetime, time, timezone

from sqlalchemy import JSON, Column, UniqueConstraint
from sqlmodel import Field, SQLModel


class TimetableVersion(SQLModel, table=True):
    __tablename__ = "timetable_versions"

    id: int | None = Field(default=None, primary_key=True)
    label: str
    source_filename: str
    uploaded_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    is_published: bool = Field(default=False, index=True)
    published_at: datetime | None = None


class TimetableGroup(SQLModel, table=True):
    __tablename__ = "timetable_groups"
    __table_args__ = (UniqueConstraint("version_id", "code"),)

    id: int | None = Field(default=None, primary_key=True)
    version_id: int = Field(foreign_key="timetable_versions.id", index=True)
    code: str = Field(index=True)  # tutorial-numeric form, e.g. "3X14" - what students search by
    alt_code: str | None = None  # practical-alpha form, e.g. "3X1D" - same group, alternate id
    branch_name: str
    sheet_name: str


class Course(SQLModel, table=True):
    __tablename__ = "courses"

    id: int | None = Field(default=None, primary_key=True)
    code: str = Field(unique=True, index=True)
    name: str | None = None  # no legend exists in the source data; falls back to code in the UI


class TimetableEntry(SQLModel, table=True):
    __tablename__ = "timetable_entries"

    id: int | None = Field(default=None, primary_key=True)
    version_id: int = Field(foreign_key="timetable_versions.id", index=True)
    group_code: str = Field(index=True)
    weekday: int  # 0=Monday .. 4=Friday
    start_time: time
    end_time: time
    course_code: str = Field(index=True)
    kind: str  # lecture | practical | tutorial | unknown
    rooms: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    faculty: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    elective_slot_id: str | None = Field(default=None, index=True)


class ElectiveChoice(SQLModel, table=True):
    __tablename__ = "elective_choices"
    __table_args__ = (UniqueConstraint("user_id", "version_id", "elective_slot_id"),)

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="users.id", index=True)
    version_id: int = Field(foreign_key="timetable_versions.id", index=True)
    group_code: str
    elective_slot_id: str = Field(index=True)
    course_code: str
    chosen_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
