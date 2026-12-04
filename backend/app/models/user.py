from datetime import datetime, timezone

from sqlmodel import Field, SQLModel


class User(SQLModel, table=True):
    __tablename__ = "users"

    id: int | None = Field(default=None, primary_key=True)
    email: str = Field(unique=True, index=True)
    hashed_password: str
    full_name: str
    role: str = Field(default="student")
    # Derived at signup from a student-format email (e.g. ssandhu_be23 -> "be", 2023).
    program_code: str | None = None
    admission_year: int | None = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
