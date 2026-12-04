from collections.abc import Generator

from sqlmodel import Session, create_engine

from app.core.config import get_settings

settings = get_settings()

engine = create_engine(
    settings.database_url,
    echo=False,
    pool_pre_ping=True,
    # Bound each worker to five total connections on the small hosted instance.
    pool_size=2,
    max_overflow=3,
    pool_timeout=30,
    pool_recycle=300,
)


def get_session() -> Generator[Session, None, None]:
    with Session(engine) as session:
        yield session
