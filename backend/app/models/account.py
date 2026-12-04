from datetime import datetime, timezone

from sqlalchemy import Column, ForeignKey, Integer
from sqlmodel import Field, SQLModel

from app.models.booking import _utc_datetime_column as _utc_column


class PasswordSetToken(SQLModel, table=True):
    """Single-use set-password link issued by an admin (new faculty account or
    a password reset). Only the SHA-256 of the random token is stored."""

    __tablename__ = "password_set_tokens"

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(sa_column=Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False))
    token_hash: str = Field(unique=True, index=True)
    purpose: str  # "setup" | "reset"
    created_by_user_id: int | None = Field(default=None, sa_column=Column(Integer, ForeignKey("users.id", ondelete="SET NULL")))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc), sa_column=_utc_column())
    expires_at: datetime = Field(sa_column=_utc_column())
    used_at: datetime | None = Field(default=None, sa_column=_utc_column(nullable=True))


class AccountEvent(SQLModel, table=True):
    """Audit trail for admin account actions: who did what to which account, when."""

    __tablename__ = "account_events"

    id: int | None = Field(default=None, primary_key=True)
    # SET NULL: the audit record outlives a deleted account.
    actor_user_id: int | None = Field(default=None, sa_column=Column(Integer, ForeignKey("users.id", ondelete="SET NULL")))
    target_user_id: int | None = Field(default=None, sa_column=Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), index=True))
    action: str  # faculty_account_created | password_reset_issued | password_set
    note: str | None = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc), sa_column=_utc_column())
