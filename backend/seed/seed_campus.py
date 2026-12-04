"""Idempotently seeds Academic Calendar events and Campus Map locations.

Run with: docker compose exec backend python -m seed.seed_campus

Sources (nothing invented):
- Events: transcribed from the official ODD SEM 2026-27 calendar image already
  in the repo, frontend/src/assets/academic-calendar.jpg.
- Locations: labels on frontend/src/assets/campus-map.png (pin positions are
  percentages read off that image), plus building codes that appear in the
  professor dataset's cabins ("322, Block C") and timetable rooms ("L102",
  "LT101") but have no label on the map - those get no pin.

Events are matched by (title, start_date), locations by name. Every row is
validated through the same schemas the admin API uses.
"""
from sqlmodel import Session, select

from app.db.session import engine
from app.models.campus import CalendarEvent, CampusLocation
from app.schemas.campus import CalendarEventCreate, CampusLocationCreate

_SRC = "Source: official academic calendar, odd semester 2026-27."
_UG1 = "UG-I, PG-I and PhD-I"
_UG2 = "UG-II, III, IV and PG-II"

EVENTS = [
    ("Teaching begins", "2026-07-27", "2026-07-27", "academic", _UG2),
    ("Frosh / Boot Camp", "2026-08-03", "2026-08-14", "event", _UG1),
    ("Teaching begins", "2026-08-17", "2026-08-17", "academic", _UG1),
    ("Janamashtmi", "2026-09-04", "2026-09-04", "holiday", "Gazetted holiday."),
    ("Mid-semester tests (MST)", "2026-09-21", "2026-10-03", "exam", _UG2),
    ("Mid-semester tests (MST)", "2026-09-28", "2026-10-10", "exam", _UG1),
    ("Gandhi Jayanti", "2026-10-02", "2026-10-02", "holiday", "Gazetted holiday."),
    ("Non-teaching day", "2026-10-19", "2026-10-19", "break", "Taught on 31 Oct instead."),
    ("Dussehra", "2026-10-20", "2026-10-20", "holiday", "Gazetted holiday."),
    ("Birthday of Maharishi Balmiki Ji", "2026-10-26", "2026-10-26", "holiday", "Gazetted holiday."),
    ("Teaching day (Monday timetable)", "2026-10-31", "2026-10-31", "academic", "In lieu of 19 Oct."),
    ("Diwali break", "2026-11-09", "2026-11-13", "break", "Non-teaching week."),
    ("Non-teaching day", "2026-11-23", "2026-11-23", "break", "Taught on 28 Nov instead."),
    ("Gurupurab (Guru Nanak Dev Ji)", "2026-11-24", "2026-11-24", "holiday", "Gazetted holiday."),
    ("Teaching day (Monday timetable)", "2026-11-28", "2026-11-28", "academic", "In lieu of 23 Nov."),
    ("Assessment / evaluation week", "2026-11-30", "2026-12-05", "academic", _UG2),
    ("End-semester tests (EST)", "2026-12-07", "2026-12-19", "exam", "All years."),
    ("Shaheedi Diwas (Guru Teg Bahadur Ji)", "2026-12-14", "2026-12-14", "holiday", "Gazetted holiday."),
    ("Evaluated EST answer sheets shown", "2026-12-17", "2026-12-18", "academic", _UG2),
    ("Evaluated EST answer sheets shown", "2026-12-20", "2026-12-21", "academic", _UG1),
    ("Evaluated EST answer sheets shown", "2027-01-04", "2027-01-05", "academic", _UG2),
]

_ON_MAP = "Labelled on the campus map."
_NOT_ON_MAP = "Not labelled on the campus map image yet; an admin can add a pin."

# (name, category, code, description, map_x %, map_y %)
LOCATIONS = [
    ("B Block", "building", "B", _ON_MAP, 75.3, 64.6),
    ("C Block", "building", "C", _ON_MAP, 75.3, 73.1),
    ("D Block", "building", "D", _ON_MAP, 75.3, 78.5),
    ("E Block", "building", "E", _ON_MAP, 86.0, 78.5),
    ("F Block", "building", "F", _ON_MAP, 85.2, 71.5),
    ("G Block", "building", "G", _ON_MAP, 67.2, 69.3),
    ("H Block", "building", "H", _ON_MAP, 88.3, 76.3),
    ("CSED", "building", "CSED", _ON_MAP, 68.8, 46.7),
    ("TAN", "building", None, _ON_MAP, 62.6, 66.8),
    ("TSLAS", "building", None, _ON_MAP, 86.6, 34.4),
    ("Directorate", "building", None, _ON_MAP, 81.1, 85.0),
    ("Dean Office", "building", None, _ON_MAP, 76.8, 46.5),
    ("Polytechnic College", "building", None, _ON_MAP, 59.0, 9.7),
    ("Block L", "building", "L", "Faculty cabins and timetable rooms L002-L430. " + _NOT_ON_MAP, None, None),
    ("Block AB", "building", "AB", "Faculty cabins. " + _NOT_ON_MAP, None, None),
    ("Block BC", "building", "BC", "Faculty cabins. " + _NOT_ON_MAP, None, None),
    ("Block CD", "building", "CD", "Faculty cabins. " + _NOT_ON_MAP, None, None),
    ("Block FC", "building", "FC", "Faculty cabins. " + _NOT_ON_MAP, None, None),
    ("LP rooms", "classroom", "LP", "Timetable rooms LP101-LP109. LP 101-103 are labelled on the campus map.", 65.4, 58.2),
    ("LT rooms", "classroom", "LT", "Timetable rooms LT101-LT403. " + _NOT_ON_MAP, None, None),
    ("T rooms", "classroom", "T", "Timetable rooms T101-T303. " + _NOT_ON_MAP, None, None),
    ("Workshop", "lab", None, _ON_MAP, 80.7, 58.9),
    ("A Hostel", "hostel", None, _ON_MAP, 37.3, 88.9),
    ("B Hostel", "hostel", None, _ON_MAP, 29.7, 88.5),
    ("C Hostel", "hostel", None, _ON_MAP, 16.7, 89.3),
    ("D Hostel", "hostel", None, _ON_MAP, 9.1, 89.3),
    ("E & G Hostel", "hostel", None, _ON_MAP, 54.9, 48.3),
    ("H Hostel", "hostel", None, _ON_MAP, 38.2, 70.8),
    ("I Hostel", "hostel", None, _ON_MAP, 58.4, 46.7),
    ("J Hostel", "hostel", None, _ON_MAP, 31.1, 70.8),
    ("K Hostel", "hostel", None, _ON_MAP, 36.1, 8.4),
    ("L Hostel", "hostel", None, _ON_MAP, 52.6, 6.8),
    ("M Hostel", "hostel", None, _ON_MAP, 15.5, 72.4),
    ("N Hostel", "hostel", None, _ON_MAP, 58.2, 53.7),
    ("O Hostel", "hostel", None, _ON_MAP, 23.3, 87.7),
    ("PG Hostel", "hostel", None, _ON_MAP, 45.4, 89.3),
    ("Q Hostel", "hostel", None, _ON_MAP, 55.1, 88.5),
    ("Library", "facility", None, _ON_MAP, 71.9, 58.9),
    ("Sports Complex", "facility", None, _ON_MAP, 45.7, 41.8),
    ("Cricket Field", "facility", None, _ON_MAP, 35.1, 27.0),
    ("Synthetic Track", "facility", None, _ON_MAP, 19.6, 44.2),
    ("Tennis Court", "facility", None, _ON_MAP, 40.8, 39.4),
    ("OAT", "facility", None, _ON_MAP, 27.4, 45.5),
    ("Fete Area", "facility", None, _ON_MAP, 37.3, 50.3),
    ("Nirvana Park", "facility", None, _ON_MAP, 58.6, 77.2),
    ("Kravings", "facility", None, _ON_MAP, 54.0, 64.4),
    ("SBOP Lawns", "facility", None, _ON_MAP, 70.0, 89.1),
    ("Auditorium", "facility", None, "Labelled “AUDI” on the campus map.", 74.2, 93.9),
    ("Guest House", "facility", None, _ON_MAP, 65.7, 93.7),
]


def _upsert(session: Session, model, existing, values: dict, stats: dict) -> None:
    if existing is None:
        session.add(model(**values))
        stats["created"] += 1
    elif any(getattr(existing, k) != v for k, v in values.items()):
        for k, v in values.items():
            setattr(existing, k, v)
        session.add(existing)
        stats["updated"] += 1
    else:
        stats["unchanged"] += 1


def seed_campus(session: Session) -> dict:
    stats = {"created": 0, "updated": 0, "unchanged": 0}
    for title, start, end, category, note in EVENTS:
        values = CalendarEventCreate(
            title=title, start_date=start, end_date=end, category=category, description=f"{note} {_SRC}"
        ).model_dump()
        existing = session.exec(
            select(CalendarEvent).where(
                CalendarEvent.title == values["title"], CalendarEvent.start_date == values["start_date"]
            )
        ).first()
        _upsert(session, CalendarEvent, existing, values, stats)

    for name, category, code, description, x, y in LOCATIONS:
        values = CampusLocationCreate(
            name=name, category=category, code=code, description=description, map_x=x, map_y=y
        ).model_dump()
        existing = session.exec(select(CampusLocation).where(CampusLocation.name == name)).first()
        _upsert(session, CampusLocation, existing, values, stats)

    session.commit()
    return stats


def main() -> None:
    with Session(engine) as session:
        print(seed_campus(session))


if __name__ == "__main__":
    main()
