from datetime import date as date_type, datetime, timezone

from sqlmodel import Field, SQLModel

EVENT_CATEGORIES = ("academic", "exam", "holiday", "break", "event")
LOCATION_CATEGORIES = ("building", "lab", "classroom", "hostel", "facility")


class CalendarEvent(SQLModel, table=True):
    __tablename__ = "calendar_events"

    id: int | None = Field(default=None, primary_key=True)
    title: str
    start_date: date_type = Field(index=True)
    end_date: date_type = Field(index=True)  # inclusive; same as start_date for one-day events
    category: str = Field(index=True)
    description: str | None = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class CampusLocation(SQLModel, table=True):
    __tablename__ = "campus_locations"

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(unique=True, index=True)
    category: str = Field(index=True)
    # Building code that professor cabins ("322, Block C") and timetable
    # rooms ("C221", "NA1(G201)") resolve to - how locations get linked.
    code: str | None = Field(default=None, unique=True, index=True)
    description: str | None = None
    # Pin position on the static campus map image, in percent (0-100).
    map_x: float | None = None
    map_y: float | None = None
