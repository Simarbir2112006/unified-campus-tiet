"""Academic Calendar + Campus Map APIs, and the campus seed script."""
import pytest
from sqlmodel import Session, delete, select

from app.db.session import engine
from app.models.campus import CalendarEvent, CampusLocation
from seed.seed_campus import EVENTS, LOCATIONS, seed_campus

MARK = "TESTFIX"


@pytest.fixture(autouse=True)
def _cleanup():
    yield
    with Session(engine) as session:
        session.exec(delete(CalendarEvent).where(CalendarEvent.title.startswith(MARK)))
        session.exec(delete(CampusLocation).where(CampusLocation.name.startswith(MARK)))
        session.commit()


def _event(**overrides):
    return {"title": f"{MARK} Fest", "start_date": "2031-03-10", "end_date": "2031-03-12", "category": "event", **overrides}


# --- calendar ---


def test_event_crud_is_admin_only(client, student_headers, admin_headers):
    assert client.post("/calendar/events", json=_event(), headers=student_headers).status_code == 403

    created = client.post("/calendar/events", json=_event(), headers=admin_headers)
    assert created.status_code == 201
    eid = created.json()["id"]

    assert client.patch(f"/calendar/events/{eid}", json={"title": f"{MARK} Renamed"}, headers=student_headers).status_code == 403
    updated = client.patch(f"/calendar/events/{eid}", json={"title": f"{MARK} Renamed"}, headers=admin_headers)
    assert updated.json()["title"] == f"{MARK} Renamed"

    assert client.delete(f"/calendar/events/{eid}", headers=student_headers).status_code == 403
    assert client.delete(f"/calendar/events/{eid}", headers=admin_headers).status_code == 200
    assert client.delete(f"/calendar/events/{eid}", headers=admin_headers).status_code == 404


def test_event_validation(client, admin_headers):
    assert client.post("/calendar/events", json=_event(end_date="2031-03-01"), headers=admin_headers).status_code == 422
    assert client.post("/calendar/events", json=_event(category="party"), headers=admin_headers).status_code == 422
    assert client.post("/calendar/events", json=_event(title=""), headers=admin_headers).status_code == 422

    eid = client.post("/calendar/events", json=_event(), headers=admin_headers).json()["id"]
    # A partial update that makes the range inverted is caught after merging.
    res = client.patch(f"/calendar/events/{eid}", json={"end_date": "2031-03-01"}, headers=admin_headers)
    assert res.status_code == 400


def test_event_range_filter_returns_overlapping_events(client, student_headers, admin_headers):
    client.post("/calendar/events", json=_event(), headers=admin_headers)  # 10-12 March

    def titles(start, end):
        res = client.get("/calendar/events", params={"start": start, "end": end, "search": MARK}, headers=student_headers)
        return [e["title"] for e in res.json()["items"]]

    assert titles("2031-03-12", "2031-03-31") == [f"{MARK} Fest"]  # overlaps last day
    assert titles("2031-03-01", "2031-03-10") == [f"{MARK} Fest"]  # overlaps first day
    assert titles("2031-03-13", "2031-03-31") == []
    assert titles("2031-02-01", "2031-03-09") == []


def test_ics_export(client, student_headers, admin_headers):
    client.post("/calendar/events", json=_event(title=f"{MARK} Fest, day; one"), headers=admin_headers)
    res = client.get("/calendar/events/export.ics", params={"start": "2031-03-01", "end": "2031-03-31"}, headers=student_headers)
    assert res.status_code == 200
    assert res.headers["content-type"].startswith("text/calendar")
    body = res.text
    assert body.startswith("BEGIN:VCALENDAR\r\n") and body.endswith("END:VCALENDAR\r\n")
    assert "DTSTART;VALUE=DATE:20310310" in body
    assert "DTEND;VALUE=DATE:20310313" in body  # exclusive end
    assert f"SUMMARY:{MARK} Fest\\, day\\; one" in body
    assert all(len(line) <= 75 for line in body.split("\r\n"))


# --- map ---


def test_location_crud_and_search(client, student_headers, admin_headers):
    payload = {"name": f"{MARK} Block", "category": "building", "code": "zq", "map_x": 10, "map_y": 20}
    assert client.post("/map/locations", json=payload, headers=student_headers).status_code == 403

    created = client.post("/map/locations", json=payload, headers=admin_headers)
    assert created.status_code == 201
    assert created.json()["code"] == "ZQ"  # normalised so room prefixes match
    lid = created.json()["id"]

    assert client.post("/map/locations", json={**payload, "code": None}, headers=admin_headers).status_code == 400  # dup name

    found = client.get("/map/locations", params={"search": "ZQ"}, headers=student_headers).json()
    assert [loc["id"] for loc in found["items"]] == [lid]
    filtered = client.get("/map/locations", params={"category": "hostel", "search": MARK}, headers=student_headers).json()
    assert filtered["items"] == []

    assert client.patch(f"/map/locations/{lid}", json={"map_x": 101}, headers=admin_headers).status_code == 422
    assert client.patch(f"/map/locations/{lid}", json={"category": "lab"}, headers=admin_headers).json()["category"] == "lab"
    assert client.delete(f"/map/locations/{lid}", headers=admin_headers).status_code == 200


def test_location_rejects_bad_category_and_code(client, admin_headers):
    base = {"name": f"{MARK} Place", "category": "building"}
    assert client.post("/map/locations", json={**base, "category": "castle"}, headers=admin_headers).status_code == 422
    assert client.post("/map/locations", json={**base, "code": "L1"}, headers=admin_headers).status_code == 422


# --- seed ---


def test_seed_campus_is_idempotent():
    with Session(engine) as session:
        seed_campus(session)
        second = seed_campus(session)
        assert second == {"created": 0, "updated": 0, "unchanged": len(EVENTS) + len(LOCATIONS)}
        codes = session.exec(select(CampusLocation.code).where(CampusLocation.code.is_not(None))).all()
        assert {"B", "C", "G", "L", "LT", "LP"} <= set(codes)
