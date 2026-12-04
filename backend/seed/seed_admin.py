"""Idempotently creates/updates the admin account from ADMIN_EMAIL / ADMIN_PASSWORD.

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

# The known local-dev convenience pair. Refused in production so a stale
# .env can never seed a guessable admin account on a real deployment.
_DEV_DEFAULT_EMAIL = "developer@thapar.edu"
_DEV_DEFAULT_PASSWORD = "Developer@123"


class SeedConfigError(ValueError):
    """Raised when ADMIN_EMAIL/ADMIN_PASSWORD are missing or unsafe to use."""


def seed_admin(session: Session, email: str, password: str, name: str) -> str:
    """Upserts the admin user by email. Returns 'created' or 'updated'."""
    email_clean = email.strip().lower()

    if not email_clean or not password:
        raise SeedConfigError(
            "ADMIN_EMAIL and ADMIN_PASSWORD must both be set (see backend/.env.example)."
        )

    if settings.environment == "production" and (
        email_clean == _DEV_DEFAULT_EMAIL and password == _DEV_DEFAULT_PASSWORD
    ):
        raise SeedConfigError(
            "Refusing to seed the default dev admin credentials with ENVIRONMENT=production."
        )

    existing = session.exec(select(User).where(User.email == email_clean)).first()

    if existing is None:
        user = User(
            email=email_clean,
            full_name=name,
            hashed_password=get_password_hash(password),
            role="admin",
        )
        session.add(user)
        session.commit()
        return "created"

    existing.role = "admin"
    existing.full_name = name
    existing.hashed_password = get_password_hash(password)
    session.add(existing)
    session.commit()
    return "updated"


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
