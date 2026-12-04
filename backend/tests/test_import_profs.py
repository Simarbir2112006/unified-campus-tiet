import pytest
from sqlmodel import Session, delete, select

from app.db.session import engine
from app.models.professor import Professor
from seed.import_profs import (
    apply_overrides,
    combine_cabin,
    expand_department,
    import_professors,
    load_dataset_rows,
    load_overrides,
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


OVERRIDES = {
    "cabin_text": [{"find": "Block L", "replace": "CSED"}],
    "records": [
        {"match": {"official_email": "Import.Alpha@example.com"}, "set": {"designation": "Assistant Professor - I"}}
    ],
}


def test_apply_overrides_replaces_whole_word_cabin_text_only():
    data = transform_row(_row())
    apply_overrides(data, OVERRIDES)
    assert data["cabin"] == "101, CSED"

    other_block = transform_row(_row(cabin_building="LT"))
    apply_overrides(other_block, OVERRIDES)
    assert other_block["cabin"] == "101, Block LT"


def test_apply_overrides_record_matches_case_insensitively():
    data = transform_row(_row(designation="Assistant Professor (C-II)"))
    assert apply_overrides(data, OVERRIDES) == {"designation"}
    assert data["designation"] == "Assistant Professor - I"

    untouched = transform_row(_row(email="someone.else@example.com", designation="Assistant Professor (C-II)"))
    apply_overrides(untouched, OVERRIDES)
    assert untouched["designation"] == "Assistant Professor (C-II)"


def test_reimport_keeps_overrides_and_stays_idempotent():
    rows = [_row(designation="Assistant Professor (C-II)")]
    with Session(engine) as session:
        assert import_professors(session, rows, set(), dry_run=False, overrides=OVERRIDES)["created"] == 1
        professor = session.exec(select(Professor).where(Professor.official_email == TEST_EMAILS[0])).one()
        assert (professor.designation, professor.cabin) == ("Assistant Professor - I", "101, CSED")

        stats = import_professors(session, rows, set(), dry_run=False, overrides=OVERRIDES)
        assert stats == {"created": 0, "updated": 0, "unchanged": 1, "rejected": 0}


def test_record_override_wins_on_a_curated_row():
    with Session(engine) as session:
        session.add(Professor(name="Dr. Curated Person", department="Mathematics",
                              designation="Curated Title", official_email="import.curated@example.com"))
        session.commit()

    overrides = {"records": [{"match": {"official_email": "import.curated@example.com"},
                              "set": {"designation": "Overridden Title"}}]}
    with Session(engine) as session:
        import_professors(session, [_row(email="import.curated@example.com")],
                          {"import.curated@example.com"}, dry_run=False, overrides=overrides)
        professor = session.exec(select(Professor).where(Professor.official_email == "import.curated@example.com")).one()
        assert professor.designation == "Overridden Title"


def test_shipped_overrides_file_corrects_the_real_dataset():
    overrides = load_overrides()
    transformed = []
    for row in load_dataset_rows():
        data = transform_row(row)
        apply_overrides(data, overrides)
        transformed.append(data)

    assert not [d for d in transformed if d["cabin"] and "Block L" in d["cabin"]]
    assert sum(1 for d in transformed if d["cabin"] and d["cabin"].endswith(", CSED")) == 179
    komal = [d for d in transformed if d["name"] == "Ms. Komal Bharti"]
    assert [d["designation"] for d in komal] == ["Assistant Professor - I"]
    # every other "(C-II)" designation is left as the source has it
    assert sum(1 for d in transformed if "(C-II)" in d["designation"]) == 8
