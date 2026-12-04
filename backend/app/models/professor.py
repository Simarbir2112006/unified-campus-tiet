from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel


class Professor(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)

    name: str = Field(index=True)
    department: str = Field(index=True)
    designation: str
    official_email: str | None = Field(default=None, unique=True, index=True)

    phone: str | None = None
    cabin: str | None = None
    subjects: str | None = None

    google_scholar_url: str | None = None
    personal_website_url: str | None = None
    linkedin_url: str | None = None
    other_links: list[dict] | None = Field(default=None, sa_column=Column(JSON))

    # Phase 3: admin links a professor record to an existing user account
    # (keyed on user_id, not email - a verified-email auto-link can be added
    # later without changing this column). Linking grants the faculty role;
    # unlinking revokes it.
    linked_user_id: int | None = Field(default=None, foreign_key="users.id", unique=True, index=True)
    auto_confirm_bookings: bool = Field(default=False)
