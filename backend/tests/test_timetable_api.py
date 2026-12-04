from pathlib import Path

import pytest
from sqlmodel import Session, delete, select

from app.db.session import engine
from app.models.timetable import Course, ElectiveChoice, TimetableEntry, TimetableGroup, TimetableVersion

pytestmark = pytest.mark.slow  # the published_version fixture uploads and parses the full workbook

TIMETABLE_FILE = Path(__file__).resolve().parents[1] / "data" / "timetable" / "TIME TABLE JULYTODEC2026.xlsx"


@pytest.fixture()
def published_version(client, admin_headers):
    with Session(engine) as session:
        previously_published_id = session.exec(
            select(TimetableVersion.id).where(TimetableVersion.is_published == True)  # noqa: E712
        ).first()

    with open(TIMETABLE_FILE, "rb") as f:
        upload_res = client.post(
            "/timetable/admin/upload",
            files={"file": ("timetable.xlsx", f, "application/octet-stream")},
            headers=admin_headers,
        )
    assert upload_res.status_code == 200
    version_id = upload_res.json()["version_id"]

    publish_res = client.post(f"/timetable/admin/versions/{version_id}/publish", headers=admin_headers)
    assert publish_res.status_code == 200

    yield version_id

    with Session(engine) as session:
        session.exec(delete(ElectiveChoice).where(ElectiveChoice.version_id == version_id))
        session.exec(delete(TimetableEntry).where(TimetableEntry.version_id == version_id))
        session.exec(delete(TimetableGroup).where(TimetableGroup.version_id == version_id))
        session.exec(delete(TimetableVersion).where(TimetableVersion.id == version_id))
        session.commit()

    # Restore whatever was published before this test, so test runs never
    # leave the real/manually-published timetable in an unpublished state.
    if previously_published_id is not None:
        with Session(engine) as session:
            restored = session.get(TimetableVersion, previously_published_id)
            if restored:
                restored.is_published = True
                session.add(restored)
                session.commit()


def test_upload_requires_admin(client, student_headers):
    with open(TIMETABLE_FILE, "rb") as f:
        response = client.post(
            "/timetable/admin/upload",
            files={"file": ("timetable.xlsx", f, "application/octet-stream")},
            headers=student_headers,
        )
    assert response.status_code == 403


def test_group_lookup_requires_login(client, published_version):
    response = client.get("/timetable/groups/3X14")
    assert response.status_code == 401


def test_group_lookup_is_case_and_space_insensitive(client, student_headers, published_version):
    for variant in ["3X14", "3x14", "3 X 14", " 3x 14 "]:
        response = client.get(f"/timetable/groups/{variant}", headers=student_headers)
        assert response.status_code == 200, f"lookup failed for {variant!r}"
        assert response.json()["group"]["code"] == "3X14"


def test_group_not_found(client, student_headers, published_version):
    response = client.get("/timetable/groups/ZZZZ", headers=student_headers)
    assert response.status_code == 404


def test_search_groups_autocomplete(client, student_headers, published_version):
    response = client.get("/timetable/groups", params={"search": "3X1"}, headers=student_headers)
    assert response.status_code == 200
    codes = [g["code"] for g in response.json()]
    assert "3X14" in codes


def test_choose_and_fetch_elective(client, student_headers, published_version):
    schedule = client.get("/timetable/groups/3X14", headers=student_headers).json()
    elective_entries = [e for e in schedule["entries"] if e["elective_slot_id"]]
    assert elective_entries, "expected at least one elective slot for 3X14"

    slot_id = elective_entries[0]["elective_slot_id"]
    chosen_code = elective_entries[0]["course_code"]

    choose_res = client.post(
        f"/timetable/groups/3X14/electives/{slot_id}",
        json={"course_code": chosen_code},
        headers=student_headers,
    )
    assert choose_res.status_code == 200

    choices_res = client.get("/timetable/groups/3X14/elective-choices", headers=student_headers)
    assert choices_res.json()[slot_id] == chosen_code


def test_choose_elective_rejects_invalid_course(client, student_headers, published_version):
    response = client.post(
        "/timetable/groups/3X14/electives/not-a-real-slot",
        json={"course_code": "FAKE999L"},
        headers=student_headers,
    )
    assert response.status_code == 400
