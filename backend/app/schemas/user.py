from datetime import datetime

from sqlmodel import SQLModel


class UserCreate(SQLModel):
    full_name: str
    email: str
    password: str
    role: str = "student"


class UserLogin(SQLModel):
    email: str
    password: str
    role: str | None = None


class UserRead(SQLModel):
    id: int
    email: str
    full_name: str
    role: str
    is_developer: bool
    created_at: datetime


class TokenResponse(SQLModel):
    access_token: str
    token_type: str = "bearer"
    user: UserRead
