"""Imports the timetable workbook and publishes it, once.

Run with: python -m seed.seed_timetable

Does nothing if a version is already published, so re-running never stacks
duplicate versions. Use the admin Timetable tab for later uploads.
"""

from pathlib import Path

from sqlmodel import Session, select

from app.db.session import engine
from app.models.timetable import TimetableVersion
from app.services.timetable_import import import_version, publish_version

WORKBOOK = Path(__file__).resolve().parents[1] / "data" / "timetable" / "TIME TABLE JULYTODEC2026.xlsx"


def seed_timetable(session: Session, path: Path = WORKBOOK) -> str:
    if session.exec(select(TimetableVersion).where(TimetableVersion.is_published == True)).first():  # noqa: E712
        return "a published version already exists; unchanged"
    version = import_version(session, str(path), path.name)
    publish_version(session, version.id)
    return f"imported and published version {version.id}"


def main() -> None:
    with Session(engine) as session:
        print(seed_timetable(session))


if __name__ == "__main__":
    main()
