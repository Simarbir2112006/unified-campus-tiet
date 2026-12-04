"""Admin-issued, single-use set-password links (new faculty accounts and
password resets). The raw token exists only in the response shown to the admin
once and in the link itself; the database keeps its SHA-256."""

import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from sqlmodel import Session, select

from app.core.config import get_settings
from app.models.account import AccountEvent, PasswordSetToken
from app.models.user import User
from app.services.notifications import email_notifier

TOKEN_TTL = timedelta(hours=72)


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def audit(session: Session, actor: User | None, target: User | None, action: str, note: str | None = None) -> None:
    session.add(AccountEvent(actor_user_id=actor.id if actor else None,
                             target_user_id=target.id if target else None, action=action, note=note))


def issue_set_password_link(session: Session, user: User, purpose: str, admin: User) -> tuple[str, datetime]:
    """Creates a new link for `user` (any older unused link stops working),
    commits, stubs the email, and returns (path with the token, expiry)."""
    now = datetime.now(timezone.utc)
    for old in session.exec(
        select(PasswordSetToken).where(PasswordSetToken.user_id == user.id, PasswordSetToken.used_at.is_(None))
    ).all():
        old.used_at = now
        session.add(old)

    token = secrets.token_urlsafe(32)
    expires_at = now + TOKEN_TTL
    session.add(PasswordSetToken(user_id=user.id, token_hash=_hash(token), purpose=purpose,
                                 created_by_user_id=admin.id, expires_at=expires_at))
    audit(session, admin, user, "faculty_account_created" if purpose == "setup" else "password_reset_issued")
    session.commit()

    # The fragment never reaches a server, so the token stays out of access logs.
    path = f"/set-password#{token}"
    base = get_settings().cors_origin_list[0] if get_settings().cors_origin_list else ""
    email_notifier.send(user.email, "Set your password",
                        f"Open this link within 72 hours to set your password: {base}{path}")
    return path, expires_at


def redeem_set_password_token(session: Session, token: str) -> User | None:
    """Returns the token's user and marks the token used, or None if it is
    unknown, already used or expired. Does not commit."""
    row = session.exec(select(PasswordSetToken).where(PasswordSetToken.token_hash == _hash(token))).first()
    now = datetime.now(timezone.utc)
    if row is None or row.used_at is not None or row.expires_at <= now:
        return None
    row.used_at = now
    session.add(row)
    return session.get(User, row.user_id)
