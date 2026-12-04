"""Idempotently imports the bulk SnapLocate professor dataset.

Run with: docker compose exec backend python -m seed.import_profs [--dry-run]

Source: data/profs/snaplocate_faculty_directory.csv (413 rows). See
docs/PROFESSOR_DATA_MAPPING.md for the full field mapping, conflict report,
and the decisions this script encodes:

- Matched by `official_email` where present; rows with no email ("NA" in the
  source) are matched by normalized (name, department) instead - confirmed
  unique within this dataset. `Professor.official_email` is nullable so
  these rows import with a null email rather than being rejected.
- Department abbreviations are expanded to full names (DEPT_MAP below).
- For the 20 professors already present via the hand-curated
  backend/seed/professors.json, `designation`, `department` and `subjects`
  are treated as curator-owned and are never overwritten by this script -
  only `name` and `cabin` get refreshed from the dataset for those rows.
  Every other (new) row is fully populated from the dataset, with
  `research_interests` used as `subjects` since the dataset has no
  equivalent "subjects taught" field.
- `teacher_code`, `bio`, `accepting_students`, `citations`, `is_verified`,
  `is_legacy` and the dataset's own `id` have no model column and are
  dropped (see docs/PROFESSOR_DATA_MAPPING.md for why).
- Team corrections live in data/overrides/professors.json and are applied to
  every row after transform (see apply_overrides), so they survive a re-import
  without touching the source file or the database by hand.
- Never deletes existing rows.
"""

import argparse
import csv
import json
import re
from pathlib import Path

from sqlmodel import Session, select

from app.db.session import engine
from app.models.professor import Professor

DATASET_FILE = Path(__file__).resolve().parents[1] / "data" / "profs" / "snaplocate_faculty_directory.csv"
CURATED_FILE = Path(__file__).parent / "professors.json"
REJECTED_FILE = Path(__file__).parent / "import_profs_rejected.csv"
OVERRIDES_FILE = DATASET_FILE.parents[1] / "overrides" / "professors.json"

DEPT_MAP = {
    "CSED": "Computer Science and Engineering",
    "ECED": "Electronics and Communication Engineering",
    "DEIE": "Electrical and Instrumentation Engineering",
}


def normalize_whitespace(value: str) -> str:
    return re.sub(r"\s+", " ", value.strip())


def normalize_name(value: str) -> str:
    name = normalize_whitespace(value)
    name = re.sub(r"^dr\.?\s*", "Dr. ", name, flags=re.IGNORECASE)
    name = re.sub(r"^prof\.?\s*", "Prof. ", name, flags=re.IGNORECASE)
    return name


def normalize_blank(value: str) -> str | None:
    cleaned = normalize_whitespace(value)
    if not cleaned or cleaned.upper() == "NA":
        return None
    return cleaned


def expand_department(dept: str) -> str:
    cleaned = normalize_whitespace(dept)
    return DEPT_MAP.get(cleaned, cleaned)


def combine_cabin(room: str, building: str) -> str | None:
    room_clean = normalize_blank(room)
    building_clean = normalize_blank(building)
    if room_clean and building_clean:
        return f"{room_clean}, Block {building_clean}"
    return room_clean or building_clean


def load_curated_emails() -> set[str]:
    if not CURATED_FILE.exists():
        return set()
    records = json.loads(CURATED_FILE.read_text())
    return {r["official_email"].strip().lower() for r in records if r.get("official_email")}


def load_dataset_rows(path: Path = DATASET_FILE) -> list[dict]:
    with path.open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def build_natural_key(row: dict) -> tuple[str, str] | None:
    """Returns ("email", value) or ("name_dept", value) - whichever natural key this row matches on."""
    email = normalize_blank(row["email"])
    if email:
        return ("email", email.lower())

    name = normalize_name(row["full_name"])
    dept = expand_department(row["dept"])
    if not name or not dept:
        return None
    return ("name_dept", f"{name.lower()}|{dept.lower()}")


def transform_row(row: dict) -> dict:
    email = normalize_blank(row["email"])
    return {
        "name": normalize_name(row["full_name"]),
        "department": expand_department(row["dept"]),
        "designation": normalize_whitespace(row["designation"]),
        "official_email": email.lower() if email else None,
        "cabin": combine_cabin(row["cabin_room"], row["cabin_building"]),
        "subjects": normalize_blank(row["research_interests"]),
    }


def load_overrides(path: Path = OVERRIDES_FILE) -> dict:
    if not path.exists():
        return {}
    return json.loads(path.read_text(encoding="utf-8"))


def apply_overrides(data: dict, overrides: dict) -> set[str]:
    """Applies the corrections to one transformed row in place. Returns the
    fields a record override set, so they win even on curator-owned rows."""
    for rule in overrides.get("cabin_text", []):
        if data["cabin"]:
            data["cabin"] = re.sub(rf"\b{re.escape(rule['find'])}\b", rule["replace"], data["cabin"])

    forced: set[str] = set()
    for record in overrides.get("records", []):
        if all(str(data.get(k) or "").lower() == str(v).lower() for k, v in record["match"].items()):
            data.update(record["set"])
            forced.update(record["set"])
    return forced


def import_professors(
    session: Session, rows: list[dict], curated_emails: set[str], dry_run: bool, overrides: dict | None = None
) -> dict:
    if overrides is None:
        overrides = load_overrides()
    stats = {"created": 0, "updated": 0, "unchanged": 0, "rejected": 0}
    rejected: list[dict] = []
    seen_keys: dict[tuple[str, str], dict] = {}

    for index, row in enumerate(rows):
        key = build_natural_key(row)
        if key is None:
            stats["rejected"] += 1
            rejected.append({**row, "_reject_reason": "missing name or department"})
            continue

        if key in seen_keys:
            stats["rejected"] += 1
            rejected.append({**row, "_reject_reason": f"duplicate of an earlier row (key={key[1]})"})
            continue
        seen_keys[key] = row

        data = transform_row(row)
        forced_fields = apply_overrides(data, overrides)
        kind, value = key

        if kind == "email":
            existing = session.exec(
                select(Professor).where(Professor.official_email == value)
            ).first()
        else:
            existing = session.exec(
                select(Professor).where(
                    Professor.official_email.is_(None),
                    Professor.name == data["name"],
                    Professor.department == data["department"],
                )
            ).first()

        if existing is None:
            if not dry_run:
                session.add(Professor(**data))
            stats["created"] += 1
            continue

        is_curated = bool(existing.official_email and existing.official_email.lower() in curated_emails)
        changed = False

        fields_to_update = ("name", "department", "designation", "subjects", "official_email", "cabin")
        if is_curated:
            # Curator-owned fields stay as-is; only refresh name/cabin from the dataset.
            fields_to_update = ("name", "cabin", *forced_fields)

        for field in fields_to_update:
            if getattr(existing, field) != data[field] and data[field] is not None:
                setattr(existing, field, data[field])
                changed = True

        if changed:
            if not dry_run:
                session.add(existing)
            stats["updated"] += 1
        else:
            stats["unchanged"] += 1

    if not dry_run:
        session.commit()

    if rejected:
        with REJECTED_FILE.open("w", newline="") as f:
            fieldnames = list(rows[0].keys()) + ["_reject_reason"]
            writer = csv.DictWriter(f, fieldnames=fieldnames)
            writer.writeheader()
            writer.writerows(rejected)

    return stats


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true", help="Report what would happen without writing to the DB")
    args = parser.parse_args()

    rows = load_dataset_rows()
    curated_emails = load_curated_emails()

    with Session(engine) as session:
        stats = import_professors(session, rows, curated_emails, dry_run=args.dry_run)

    mode = "DRY RUN - " if args.dry_run else ""
    print(
        f"{mode}Import complete: {stats['created']} created, {stats['updated']} updated, "
        f"{stats['unchanged']} unchanged, {stats['rejected']} rejected "
        f"(from {len(rows)} row(s) in {DATASET_FILE.name})."
    )
    if stats["rejected"]:
        print(f"Rejected rows written to {REJECTED_FILE}")


if __name__ == "__main__":
    main()
