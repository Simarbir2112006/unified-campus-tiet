# Seed Data

Development-only, version-controlled seed data for this project's modules.

## Admin Account

`seed_admin.py` creates an admin from the `ADMIN_EMAIL` / `ADMIN_PASSWORD`
environment variables (see `backend/.env.example`). Startup does not create
schemas or seed accounts. Existing accounts are left entirely unchanged when
the script is run again. The built-in development credentials are rejected
outside development. For production, use unique credentials and run this
command manually from a trusted environment after migrations; never put
production credentials in source control.

```bash
docker compose exec backend python -m seed.seed_admin
```

Safe to run repeatedly - an existing account returns `already exists; unchanged`.

## Professor Directory

Development-only, version-controlled seed data for the Professor Directory.

## Files

- `professors.json` — hand-curated seed data loaded into the database: 20
  verified professor records. Add more verified records here as they become available.
- `professors.example.json` — a template showing the JSON shape for one record.
  **Never loaded by the script** — reference only.
- `seed_professors.py` — the idempotent loader.

## Fields

| Field                   | Required | Notes                                  |
|--------------------------|----------|-----------------------------------------|
| `name`                   | yes      |                                         |
| `department`              | yes      |                                         |
| `designation`             | yes      |                                         |
| `official_email`          | yes      | Unique key — used to detect duplicates |
| `phone`                   | no       |                                         |
| `cabin`                   | no       |                                         |
| `subjects`                | no       |                                         |
| `google_scholar_url`      | no       |                                         |
| `personal_website_url`    | no       |                                         |
| `linkedin_url`            | no       |                                         |
| `other_links`             | no       | List of `{"label": ..., "url": ...}`   |

## Adding real records

Append verified professor objects to `professors.json`, following the shape in
`professors.example.json`. Only add records you can personally verify — do not
invent or scrape data.

## Running the seed

Requires the Docker stack to be up and migrations applied (see the main
[README](../../README.md)).

```bash
docker compose exec backend python -m seed.seed_professors
```

Safe to run repeatedly: records are matched by `official_email`. Existing rows
are updated in place if their fields changed, new rows are inserted, and rows
already in the database that aren't in `professors.json` are left untouched
(never deleted).

## Bulk Professor Import (`data/profs/`)

`import_profs.py` imports the full 413-row SnapLocate dataset
(`data/profs/snaplocate_faculty_directory.csv`, mounted into the backend
container read-only at `/app/data`). See `docs/PROFESSOR_DATA_MAPPING.md` for
the full field mapping and the conflict decisions this script encodes
(department abbreviation expansion, nullable email for the 35 rows with no
real email, preserving curated `designation`/`subjects` for the 20
professors already seeded via `professors.json` above).

```bash
docker compose exec backend python -m seed.import_profs --dry-run   # preview counts only
docker compose exec backend python -m seed.import_profs             # actually import
```

Idempotent (matched by email, or by name+department for the no-email rows),
never deletes. Any row that can't be matched or is a duplicate within the
source file is written to `backend/seed/import_profs_rejected.csv`
(gitignored).

## Lost & Found Demo Data

**⚠️ Fictional demo data.** Every name, roll number, contact number and item
in this dataset is made up for demonstration purposes. It does not describe
any real student, real lost item, or real report. Do not treat it as real
data and do not add real reports here.

### Purpose

Gives the Lost & Found module 10 realistic-looking demo reports (with a mix
of statuses, types and photos) to demo or develop against, without needing to
file reports through the UI one at a time.

### Files

- `lost_found_reports.json` — the 10 fictional demo records.
- `seed_lost_found.py` — the idempotent loader.
- `demo_photos/` — a handful of small, generic placeholder images referenced
  by some of the demo records. **Gitignored** — never committed. If this
  directory is missing or a referenced file isn't in it, the seed script
  fails with a clear error rather than silently skipping the photo.

### Fields

| Field            | Required | Notes                                                     |
|-------------------|----------|-------------------------------------------------------------|
| `demo_key`        | yes      | Human-readable, unique identifier for this JSON record. Not stored in the database — see "Idempotency" below. |
| `type`            | yes      | `LOST` or `FOUND`                                          |
| `item_name`       | yes      |                                                             |
| `description`     | yes      |                                                             |
| `location`        | yes      |                                                             |
| `date`            | yes      | ISO date, e.g. `2026-09-02`                                 |
| `photo`           | no       | Filename of an image in `demo_photos/`, or `null`           |
| `reporter_name`   | yes      | Fictional                                                   |
| `roll_number`     | yes      | Fictional, always `DEMO-...` — see "Idempotency" below      |
| `contact_number`  | yes      | Fictional                                                   |
| `status`          | yes      | `OPEN` or `RESOLVED`                                         |

### Running the seed

Requires the Docker stack to be up and migrations applied.

```bash
docker compose exec backend python -m seed.seed_lost_found
```

### Photo handling

A referenced photo is copied through the storage abstraction. Development
stores files in the configured local upload directory and writes a legacy
`/uploads/<filename>` path; the API continues serving these paths. When
S3-compatible storage is configured, the seed stores the resulting object key
and the API streams the image from the private bucket. The script is development-only and refuses to
run in production.

### Idempotency

`LostFoundReport` has no natural unique field, and this seed intentionally
does **not** add one to the schema just to support seeding. Instead, every
demo record's `roll_number` is a deterministic, obviously-fake value derived
from its `demo_key` (e.g. `demo-lost-wallet-001` → `DEMO-LOST-WALLET-001`),
and the loader rejects any record whose `roll_number` doesn't start with
`DEMO-`. The script matches existing rows by `roll_number`:

- Running it repeatedly updates the same 10 rows in place if a field changed,
  and never creates duplicates.
- Rows already in the database that aren't part of this demo set (i.e. every
  real report, which will never have a `DEMO-...` roll number) are always
  left untouched — the script never deletes anything.

## Booking Demo Data

**⚠️ Fictional demo data.** Creates two demo accounts (a student and a
faculty member) and links the faculty account to a real seeded professor
(`Dr. Neeraj Kumar`) with a full week of availability windows, so the whole
booking flow (book → confirm → admin overview) can be exercised manually
without registering accounts or admin-linking a professor by hand first.

```bash
docker compose exec backend python -m seed.seed_booking_demo
```

This demo seed is for local development only; do not run it in production.

Prints the demo credentials on success. Safe to run repeatedly — matched by
email (users) and by `(professor_id, weekday)` (availability windows).

**Delete before any real deployment:**

```bash
docker compose exec backend python -m seed.seed_booking_demo --delete
```

Removes the two demo accounts, their availability windows, and any
appointments booked by the demo student. Never touches real accounts, or
appointments other students made with the same real professor.
