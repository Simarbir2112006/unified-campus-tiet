from datetime import date, datetime, time

from sqlmodel import SQLModel


class AvailabilityWindowCreate(SQLModel):
    weekday: int
    start_time: time
    end_time: time
    slot_minutes: int = 15
    max_per_day: int | None = None


class AvailabilityWindowRead(AvailabilityWindowCreate):
    id: int
    professor_id: int


class AvailabilityBlackoutCreate(SQLModel):
    date: date
    reason: str | None = None


class AvailabilityBlackoutRead(AvailabilityBlackoutCreate):
    id: int
    professor_id: int


class AppointmentCreate(SQLModel):
    professor_id: int
    start_at: datetime
    purpose: str
    group_code: str | None = None  # optional, enables the timetable-clash warning


class AppointmentProposalRead(SQLModel):
    id: int
    round: int
    start_at: datetime
    end_at: datetime
    note: str | None = None
    created_at: datetime


class AppointmentEventRead(SQLModel):
    id: int
    actor_user_id: int | None
    actor_role: str
    action: str
    note: str | None = None
    created_at: datetime


class AppointmentRead(SQLModel):
    id: int
    professor_id: int
    professor_name: str | None = None
    student_user_id: int
    student_name: str | None = None
    start_at: datetime
    end_at: datetime
    purpose: str
    status: str
    round: int
    created_at: datetime


class AppointmentDetailRead(AppointmentRead):
    proposals: list[AppointmentProposalRead] = []
    events: list[AppointmentEventRead] = []


class ClashCheckResponse(SQLModel):
    clash: bool


class DeclineRequest(SQLModel):
    note: str | None = None


class ConfirmRequest(SQLModel):
    note: str | None = None


class ProposeRequest(SQLModel):
    slots: list[datetime]
    note: str | None = None


class AcceptProposalRequest(SQLModel):
    start_at: datetime


class RequestOtherDayRequest(SQLModel):
    start_at: datetime
    purpose: str | None = None


class WithdrawRequest(SQLModel):
    note: str | None = None


class CancelRequest(SQLModel):
    note: str | None = None


class NotificationRead(SQLModel):
    id: int
    appointment_id: int
    message: str
    created_at: datetime
    read_at: datetime | None = None
