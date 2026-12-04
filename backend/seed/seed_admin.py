"""Creates an admin account from ADMIN_EMAIL / ADMIN_PASSWORD without overwrites.

Run with: docker compose exec backend python -m seed.seed_admin

This is the only way to get an admin account - nothing is auto-seeded on
startup. Requires both ADMIN_EMAIL and ADMIN_PASSWORD to be set in the
environment; fails with a clear error otherwise. Matched and upserted by
email - safe to run repeatedly.
"""

from sqlmodel import Session, select

from app.core.config import get_settings
from app.core.security import get_password_hash
from app.db.session import engine
from app.models.user import User

settings = get_settings()

# The known local-dev convenience pair. Refused outside development so a stale
# .env can never seed a guessable admin account in a deployed environment.
_DEV_DEFAULT_EMAIL = "developer@thapar.edu"
_DEV_DEFAULT_PASSWORD = "Developer@123"


class SeedConfigError(ValueError):
    """Raised when ADMIN_EMAIL/ADMIN_PASSWORD are missing or unsafe to use."""


def seed_admin(session: Session, email: str, password: str, name: str) -> str:
    """Create a missing admin. Existing accounts and password hashes stay unchanged."""
    email_clean = email.strip().lower()

    if not email_clean or not password:
        raise SeedConfigError(
            "ADMIN_EMAIL and ADMIN_PASSWORD must both be set (see backend/.env.example)."
        )

    if settings.environment != "development" and (
        email_clean == _DEV_DEFAULT_EMAIL or password == _DEV_DEFAULT_PASSWORD
    ):
        raise SeedConfigError(
            "Refusing to seed the built-in development credentials outside development."
        )

    existing = session.exec(select(User).where(User.email == email_clean)).first()

    if existing is not None:
        return "already exists; unchanged"

    user = User(
        email=email_clean,
        full_name=name,
        hashed_password=get_password_hash(password),
        role="admin",
    )
    session.add(user)
    session.commit()
    return "created"


def main() -> None:
    with Session(engine) as session:
        result = seed_admin(
            session,
            email=settings.admin_email,
            password=settings.admin_password,
            name=settings.admin_name,
        )
    print(f"Admin account {result}: {settings.admin_email.strip().lower()}")


if __name__ == "__main__":
    main()
