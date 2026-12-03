from datetime import date as date_type, datetime, time, timezone
from enum import Enum

from sqlalchemy import Column, DateTime
from sqlmodel import Field, SQLModel

def _utc_datetime_column(nullable: bool = False):
    # Postgres' plain TIMESTAMP WITHOUT TIME ZONE silently drops tzinfo on
    # round-trip, which breaks aware/naive arithmetic against a fresh
    # datetime.now(timezone.utc). Appointment times need real TIMESTAMPTZ
    # columns so they always come back tz-aware UTC. (A fresh Column must be
    # created per field - SQLAlchemy Column instances can't be shared.)
    return Column(DateTime(timezone=True), nullable=nullable)


class AvailabilityWindow(SQLModel, table=True):
    __tablename__ = "availability_windows"

    id: int | None = Field(default=None, primary_key=True)
    professor_id: int = Field(foreign_key="professor.id", index=True)
    weekday: int  # 0=Monday .. 6=Sunday
    start_time: time
    end_time: time
    slot_minutes: int = Field(default=15)
    max_per_day: int | None = None


class AvailabilityBlackout(SQLModel, table=True):
    __tablename__ = "availability_blackouts"

    id: int | None = Field(default=None, primary_key=True)
    professor_id: int = Field(foreign_key="professor.id", index=True)
    date: date_type
    reason: str | None = None


class AppointmentStatus(str, Enum):
    PENDING = "pending"
    RESCHEDULE_PROPOSED = "reschedule_proposed"
    CONFIRMED = "confirmed"
    DECLINED = "declined"
    CANCELLED = "cancelled"
    EXPIRED = "expired"
    COMPLETED = "completed"
    NO_SHOW = "no_show"


MAX_ROUNDS_PER_THREAD = 3
PENDING_EXPIRY_HOURS = 72
PROPOSAL_EXPIRY_HOURS = 48
MAX_ACTIVE_THREADS_PER_STUDENT = 3
MAX_PROPOSALS_PER_ROUND = 3
PURPOSE_MAX_LENGTH = 280

# A thread is "active" (counts against per-student/per-pair limits, and can
# still be acted on) while in one of these statuses.
ACTIVE_THREAD_STATUSES = (
    AppointmentStatus.PENDING,
    AppointmentStatus.RESCHEDULE_PROPOSED,
    AppointmentStatus.CONFIRMED,
)


class Appointment(SQLModel, table=True):
    """The negotiation thread itself - one row per student/professor
    request, mutated in place as rounds progress. `round` increments only
    when the student submits a new requested time after a declined
    proposal; `round_started_at` anchors expiry for the *current* round."""

    __tablename__ = "appointments"

    id: int | None = Field(default=None, primary_key=True)
    professor_id: int = Field(foreign_key="professor.id", index=True)
    student_user_id: int = Field(foreign_key="users.id", index=True)
    start_at: datetime = Field(sa_column=_utc_datetime_column())  # always stored UTC
    end_at: datetime = Field(sa_column=_utc_datetime_column())
    purpose: str
    group_code: str | None = None  # optional, re-used for the timetable-clash warning
    status: AppointmentStatus = Field(default=AppointmentStatus.PENDING, index=True)
    round: int = Field(default=1)
    round_started_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc), sa_column=_utc_datetime_column()
    )
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc), sa_column=_utc_datetime_column()
    )
    cancelled_at: datetime | None = Field(default=None, sa_column=_utc_datetime_column(nullable=True))


class AppointmentProposal(SQLModel, table=True):
    """One alternative slot offered by the professor in a given round (up to
    MAX_PROPOSALS_PER_ROUND per round). Scoped by (appointment_id, round) -
    a new round's proposals simply don't match the current round filter,
    which is what "releases" the previous round's held slots."""

    __tablename__ = "appointment_proposals"

    id: int | None = Field(default=None, primary_key=True)
    appointment_id: int = Field(foreign_key="appointments.id", index=True)
    round: int
    start_at: datetime = Field(sa_column=_utc_datetime_column())
    end_at: datetime = Field(sa_column=_utc_datetime_column())
    note: str | None = None
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc), sa_column=_utc_datetime_column()
    )


class AppointmentEvent(SQLModel, table=True):
    """Full audit trail for a thread: who did what, when, with what note.
    Both parties and admin read this to render the thread timeline."""

    __tablename__ = "appointment_events"

    id: int | None = Field(default=None, primary_key=True)
    appointment_id: int = Field(foreign_key="appointments.id", index=True)
    actor_user_id: int | None = Field(default=None, foreign_key="users.id")
    actor_role: str  # "student" | "faculty" | "admin" | "system"
    action: str
    note: str | None = None
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc), sa_column=_utc_datetime_column()
    )


class Notification(SQLModel, table=True):
    __tablename__ = "notifications"

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="users.id", index=True)
    appointment_id: int = Field(foreign_key="appointments.id")
    message: str
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc), sa_column=_utc_datetime_column()
    )
    read_at: datetime | None = Field(default=None, sa_column=_utc_datetime_column(nullable=True))
