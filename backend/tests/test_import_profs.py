import pytest
from sqlmodel import Session, delete, select

from app.db.session import engine
from app.models.professor import Professor
from seed.import_profs import (
    combine_cabin,
    expand_department,
    import_professors,
    normalize_blank,
    normalize_name,
    transform_row,
)

TEST_EMAILS = ["import.alpha@example.com", "import.curated@example.com"]
TEST_NAME_DEPT = ("Import No Email", "Mathematics")


@pytest.fixture(autouse=True)
def cleanup_imported_professors():
    yield

    with Session(engine) as session:
        session.exec(delete(Professor).where(Professor.official_email.in_(TEST_EMAILS)))
        session.exec(
            delete(Professor).where(
                Professor.name == TEST_NAME_DEPT[0],
                Professor.department == TEST_NAME_DEPT[1],
            )
        )
        session.commit()


def _row(**overrides):
    base = {
        "full_name": "Dr.Test Person",
        "dept": "CSED",
        "designation": "Assistant Professor",
        "email": "import.alpha@example.com",
        "teacher_code": "",
        "cabin_room": "101",
        "cabin_building": "L",
        "bio": "Testing",
        "research_interests": "Testing Methodology",
        "accepting_students": "True",
        "citations": "0",
        "is_verified": "False",
        "is_legacy": "True",
        "id": "test-id",
    }
    base.update(overrides)
    return base


def test_normalize_name_adds_title_period_and_space():
    assert normalize_name("Dr.Test  Person") == "Dr. Test Person"
    assert normalize_name("prof John Smith") == "Prof. John Smith"


def test_normalize_blank_treats_na_as_none():
    assert normalize_blank("  NA ") is None
    assert normalize_blank("") is None
    assert normalize_blank("Real Value") == "Real Value"


def test_expand_department_maps_known_abbreviations():
    assert expand_department("CSED") == "Computer Science and Engineering"
    assert expand_department("Mathematics") == "Mathematics"


def test_combine_cabin_joins_room_and_building():
    assert combine_cabin("101", "L") == "101, Block L"
    assert combine_cabin("NA", "L") == "L"
    assert combine_cabin("NA", "NA") is None


def test_transform_row_lowercases_email():
    data = transform_row(_row(email="Import.Alpha@Example.com"))
    assert data["official_email"] == "import.alpha@example.com"
    assert data["department"] == "Computer Science and Engineering"


def test_import_creates_then_is_idempotent():
    rows = [_row()]

    with Session(engine) as session:
        stats = import_professors(session, rows, curated_emails=set(), dry_run=False)
        assert stats == {"created": 1, "updated": 0, "unchanged": 0, "rejected": 0}

        stats = import_professors(session, rows, curated_emails=set(), dry_run=False)
        assert stats == {"created": 0, "updated": 0, "unchanged": 1, "rejected": 0}


def test_import_no_email_row_matched_by_name_and_department():
    rows = [_row(email="NA", full_name="Import No Email", dept="Mathematics")]

    with Session(engine) as session:
        stats = import_professors(session, rows, curated_emails=set(), dry_run=False)
        assert stats["created"] == 1

        professor = session.exec(
            select(Professor).where(Professor.name == "Import No Email")
        ).first()
        assert professor is not None
        assert professor.official_email is None

        stats = import_professors(session, rows, curated_emails=set(), dry_run=False)
        assert stats == {"created": 0, "updated": 0, "unchanged": 1, "rejected": 0}


def test_import_preserves_curated_designation_and_subjects():
    with Session(engine) as session:
        session.add(
            Professor(
                name="Dr. Curated Person",
                department="Computer Science and Engineering",
                designation="Professor & Dean (Curated Title)",
                official_email="import.curated@example.com",
                subjects="Hand-curated subjects",
            )
        )
        session.commit()

    rows = [
        _row(
            email="import.curated@example.com",
            full_name="Dr. Curated Person",
            designation="Assistant Professor",
            research_interests="Dataset research interests",
            cabin_room="999",
            cabin_building="Z",
        )
    ]

    with Session(engine) as session:
        stats = import_professors(
            session, rows, curated_emails={"import.curated@example.com"}, dry_run=False
        )
        assert stats["updated"] == 1

        professor = session.exec(
            select(Professor).where(Professor.official_email == "import.curated@example.com")
        ).first()
        assert professor.designation == "Professor & Dean (Curated Title)"
        assert professor.subjects == "Hand-curated subjects"
        assert professor.cabin == "999, Block Z"


def test_import_rejects_duplicate_rows_in_source():
    rows = [_row(), _row()]

    with Session(engine) as session:
        stats = import_professors(session, rows, curated_emails=set(), dry_run=False)
        assert stats == {"created": 1, "updated": 0, "unchanged": 0, "rejected": 1}
