from sqlmodel import SQLModel


class SocietyRead(SQLModel):
    id: int
    name: str
    category: str
    description: str

    email: str | None = None
    website_url: str | None = None
    member_count: int | None = None
    presidents: str | None = None
    vice_presidents: str | None = None
    logo_url: str | None = None
    cover_url: str | None = None


class SocietyCreate(SQLModel):
    name: str
    category: str
    description: str

    email: str | None = None
    website_url: str | None = None
    member_count: int | None = None
    presidents: str | None = None
    vice_presidents: str | None = None
    logo_url: str | None = None
    cover_url: str | None = None


class SocietyPage(SQLModel):
    items: list[SocietyRead]
    total: int
    limit: int
    offset: int


class SocietyUpdate(SQLModel):
    name: str | None = None
    category: str | None = None
    description: str | None = None
    email: str | None = None
    website_url: str | None = None
    member_count: int | None = None
    presidents: str | None = None
    vice_presidents: str | None = None
    logo_url: str | None = None
    cover_url: str | None = None
