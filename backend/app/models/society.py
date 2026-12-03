from sqlmodel import Field, SQLModel


class Society(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)

    name: str = Field(unique=True, index=True)
    category: str = Field(index=True)
    description: str

    email: str | None = None
    website_url: str | None = None
    member_count: int | None = None
    presidents: str | None = None
    vice_presidents: str | None = None
    logo_url: str | None = None
    cover_url: str | None = None
