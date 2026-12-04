from sqlmodel import SQLModel


class ProfessorRead(SQLModel):
    id: int
    name: str
    department: str
    designation: str
    official_email: str | None = None

    phone: str | None = None
    cabin: str | None = None
    subjects: str | None = None

    google_scholar_url: str | None = None
    personal_website_url: str | None = None
    linkedin_url: str | None = None
    other_links: list[dict] | None = None

    linked_user_id: int | None = None
    auto_confirm_bookings: bool = False


class LinkUserRequest(SQLModel):
    user_id: int


class ProfessorPage(SQLModel):
    items: list[ProfessorRead]
    total: int
    limit: int
    offset: int


class ProfessorCreate(SQLModel):
    name: str
    department: str
    designation: str
    official_email: str | None = None

    phone: str | None = None
    cabin: str | None = None
    subjects: str | None = None

    google_scholar_url: str | None = None
    personal_website_url: str | None = None
    linkedin_url: str | None = None
    other_links: list[dict] | None = None


class ProfessorUpdate(SQLModel):
    name: str | None = None
    department: str | None = None
    designation: str | None = None
    official_email: str | None = None

    phone: str | None = None
    cabin: str | None = None
    subjects: str | None = None

    google_scholar_url: str | None = None
    personal_website_url: str | None = None
    linkedin_url: str | None = None
    other_links: list[dict] | None = None
