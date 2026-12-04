from datetime import datetime

from pydantic import computed_field
from sqlmodel import Field, SQLModel

from app.core.email_rules import year_of_study


# Length caps are enforced here, before the router's injection-signature scan,
# because those regexes are quadratic on long input.
class UserCreate(SQLModel):
    full_name: str = Field(max_length=70)
    email: str = Field(max_length=100)
    password: str = Field(max_length=128)
    role: str = Field(default="student", max_length=20)


class UserLogin(SQLModel):
    email: str = Field(max_length=100)
    # Looser than register's 128: seed_admin sets ADMIN_PASSWORD with no cap.
    password: str = Field(max_length=1024)
    role: str | None = Field(default=None, max_length=20)


class UserRead(SQLModel):
    id: int
    email: str
    full_name: str
    role: str
    created_at: datetime
    program_code: str | None = None
    admission_year: int | None = None

    @computed_field
    @property
    def year_of_study(self) -> int | None:
        return year_of_study(self.program_code, self.admission_year)


class TokenResponse(SQLModel):
    access_token: str
    token_type: str = "bearer"
    user: UserRead


class SetPasswordRequest(SQLModel):
    token: str = Field(max_length=128)
    password: str = Field(max_length=1024)


class CreateFacultyRequest(SQLModel):
    professor_id: int
    email: str = Field(max_length=254)


class SetPasswordLinkResponse(SQLModel):
    """Returned once to the admin; the path holds the only copy of the token."""
    user_id: int
    email: str
    set_password_path: str
    expires_at: datetime


class AdminUserRead(UserRead):
    # student | faculty | professor (an imported professor's email) | unrecognised
    email_format: str
    linked_professor_id: int | None = None
    linked_professor_name: str | None = None
    # Professor whose email matches this user's; shown to the admin, never linked automatically.
    suggested_professor_id: int | None = None
    suggested_professor_name: str | None = None
