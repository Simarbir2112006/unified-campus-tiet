"""Idempotently imports the bulk SnapLocate societies dataset.

Run with: docker compose exec backend python -m seed.import_societies [--dry-run]

Source: data/society/snaplocate_societies_directory.csv (59 rows, all with a
unique, non-blank `name` - confirmed the natural key to upsert on). Dropped
fields: `is_legacy` and the dataset's own `id` (undocumented/internal to the
scrape, no model equivalent - same reasoning as the professor import, see
docs/PROFESSOR_DATA_MAPPING.md). `member_count` is blank on every row in this
dump but kept as a nullable column for when real data shows up.
"""

import argparse
import csv
import re
from pathlib import Path

from sqlmodel import Session, select

from app.db.session import engine
from app.models.society import Society

DATASET_FILE = Path(__file__).resolve().parents[1] / "data" / "society" / "snaplocate_societies_directory.csv"
REJECTED_FILE = Path(__file__).parent / "import_societies_rejected.csv"


def normalize_whitespace(value: str) -> str:
    return re.sub(r"\s+", " ", value.strip())


def normalize_blank(value: str) -> str | None:
    cleaned = normalize_whitespace(value)
    if not cleaned or cleaned.upper() == "NA":
        return None
    return cleaned


def parse_member_count(value: str) -> int | None:
    cleaned = normalize_blank(value)
    if cleaned is None:
        return None
    try:
        return int(cleaned)
    except ValueError:
        return None


def load_dataset_rows(path: Path = DATASET_FILE) -> list[dict]:
    with path.open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def transform_row(row: dict) -> dict:
    email = normalize_blank(row["email_id"])
    return {
        "name": normalize_whitespace(row["name"]),
        "category": normalize_whitespace(row["category"]),
        "description": normalize_whitespace(row["description"]),
        "email": email.lower() if email else None,
        "website_url": normalize_blank(row["website_link"]),
        "member_count": parse_member_count(row["member_count"]),
        "presidents": normalize_blank(row["presidents"]),
        "vice_presidents": normalize_blank(row["vice_presidents"]),
        "logo_url": normalize_blank(row["logo_img"]),
        "cover_url": normalize_blank(row["cover_url"]),
    }


def import_societies(session: Session, rows: list[dict], dry_run: bool = False) -> dict:
    stats = {"created": 0, "updated": 0, "unchanged": 0, "rejected": 0}
    rejected: list[dict] = []
    seen_names: set[str] = set()

    for row in rows:
        name = normalize_whitespace(row["name"]) if row.get("name") else ""
        if not name or not row.get("category", "").strip() or not row.get("description", "").strip():
            stats["rejected"] += 1
            rejected.append({**row, "_reject_reason": "missing name, category, or description"})
            continue

        key = name.lower()
        if key in seen_names:
            stats["rejected"] += 1
            rejected.append({**row, "_reject_reason": f"duplicate of an earlier row (name={name})"})
            continue
        seen_names.add(key)

        data = transform_row(row)
        existing = session.exec(select(Society).where(Society.name == data["name"])).first()

        if existing is None:
            if not dry_run:
                session.add(Society(**data))
            stats["created"] += 1
            continue

        changed = False
        for field, value in data.items():
            if getattr(existing, field) != value:
                setattr(existing, field, value)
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

    with Session(engine) as session:
        stats = import_societies(session, rows, dry_run=args.dry_run)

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
