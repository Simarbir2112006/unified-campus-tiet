import pytest
from sqlmodel import Session, delete, select

from app.db.session import engine
from app.models.society import Society
from seed.import_societies import import_societies, normalize_blank, parse_member_count, transform_row

TEST_NAMES = ["Import Test Society", "Import Test Society Two"]


@pytest.fixture(autouse=True)
def cleanup_imported_societies():
    yield

    with Session(engine) as session:
        session.exec(delete(Society).where(Society.name.in_(TEST_NAMES)))
        session.commit()


def _row(**overrides):
    base = {
        "name": "Import Test Society",
        "category": "Technical",
        "description": "A society for testing imports.",
        "email_id": "ImportTest@Thapar.edu",
        "website_link": "https://example.com",
        "member_count": "",
        "presidents": "Dr. Test President (test@thapar.edu)",
        "vice_presidents": "",
        "is_legacy": "True",
        "id": "test-id",
        "logo_img": "",
        "cover_url": "",
    }
    base.update(overrides)
    return base


def test_normalize_blank_treats_na_as_none():
    assert normalize_blank("NA") is None
    assert normalize_blank("") is None
    assert normalize_blank(" Real ") == "Real"


def test_parse_member_count_handles_blank_and_non_numeric():
    assert parse_member_count("") is None
    assert parse_member_count("NA") is None
    assert parse_member_count("42") == 42


def test_transform_row_lowercases_email_and_parses_member_count():
    data = transform_row(_row(member_count="15"))
    assert data["email"] == "importtest@thapar.edu"
    assert data["member_count"] == 15
    assert data["vice_presidents"] is None


def test_import_creates_then_is_idempotent():
    rows = [_row()]

    with Session(engine) as session:
        stats = import_societies(session, rows, dry_run=False)
        assert stats == {"created": 1, "updated": 0, "unchanged": 0, "rejected": 0}

        stats = import_societies(session, rows, dry_run=False)
        assert stats == {"created": 0, "updated": 0, "unchanged": 1, "rejected": 0}


def test_import_updates_changed_fields():
    with Session(engine) as session:
        import_societies(session, [_row()], dry_run=False)

    rows = [_row(description="An updated description.")]
    with Session(engine) as session:
        stats = import_societies(session, rows, dry_run=False)
        assert stats == {"created": 0, "updated": 1, "unchanged": 0, "rejected": 0}

        society = session.exec(
            select(Society).where(Society.name == "Import Test Society")
        ).first()
        assert society.description == "An updated description."


def test_import_rejects_duplicate_and_missing_rows():
    rows = [
        _row(),
        _row(),
        _row(name="Import Test Society Two", category=""),
    ]

    with Session(engine) as session:
        stats = import_societies(session, rows, dry_run=False)
        assert stats == {"created": 1, "updated": 0, "unchanged": 0, "rejected": 2}
