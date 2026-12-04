from datetime import date
from typing import Literal

from pydantic import Field, model_validator
from sqlmodel import SQLModel

EventCategory = Literal["academic", "exam", "holiday", "break", "event"]
LocationCategory = Literal["building", "lab", "classroom", "hostel", "facility"]


class _DateRangeCheck(SQLModel):
    @model_validator(mode="after")
    def _end_not_before_start(self):
        start, end = getattr(self, "start_date", None), getattr(self, "end_date", None)
        if start and end and end < start:
            raise ValueError("end_date must be on or after start_date")
        return self


class CalendarEventCreate(_DateRangeCheck):
    title: str = Field(min_length=1, max_length=200)
    start_date: date
    end_date: date
    category: EventCategory
    description: str | None = Field(default=None, max_length=2000)


class CalendarEventUpdate(_DateRangeCheck):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    start_date: date | None = None
    end_date: date | None = None
    category: EventCategory | None = None
    description: str | None = Field(default=None, max_length=2000)


class CalendarEventRead(SQLModel):
    id: int
    title: str
    start_date: date
    end_date: date
    category: str
    description: str | None = None


class CalendarEventPage(SQLModel):
    items: list[CalendarEventRead]
    total: int
    limit: int
    offset: int


class CampusLocationCreate(SQLModel):
    name: str = Field(min_length=1, max_length=120)
    category: LocationCategory
    code: str | None = Field(default=None, max_length=20, pattern=r"^[A-Za-z]+$")
    description: str | None = Field(default=None, max_length=2000)
    map_x: float | None = Field(default=None, ge=0, le=100)
    map_y: float | None = Field(default=None, ge=0, le=100)


class CampusLocationUpdate(SQLModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    category: LocationCategory | None = None
    code: str | None = Field(default=None, max_length=20, pattern=r"^[A-Za-z]+$")
    description: str | None = Field(default=None, max_length=2000)
    map_x: float | None = Field(default=None, ge=0, le=100)
    map_y: float | None = Field(default=None, ge=0, le=100)


class CampusLocationRead(SQLModel):
    id: int
    name: str
    category: str
    code: str | None = None
    description: str | None = None
    map_x: float | None = None
    map_y: float | None = None


class CampusLocationPage(SQLModel):
    items: list[CampusLocationRead]
    total: int
    limit: int
    offset: int
