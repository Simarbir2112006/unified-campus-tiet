# UCMS — Status

_Last updated: 2026-12-03. This document reflects what was actually run and observed, not assumptions._

## Session handoff (end of Phase 4, 2026-12-03)

### Done
- **Rename**: "UNI CAMPUS" is now "Thapar University", set once in `frontend/src/brand.js` (`APP_NAME`, `LOGO_SRC`, `DISCLAIMER`). The logo is copied from `docs/brand/logo.png`. The disclaimer is shown in the footer and on the login page.
- **Booking follow-ups (Phase 3)**:
  - `auto_confirm_bookings` is off by default and is a checkbox in the professor's availability screen.
  - Auto-confirm and the professor's Confirm action both check slot occupancy (confirmed bookings and live proposals), student overlap and the daily maximum.
  - Blackout dates can be listed and deleted, with a small UI in the availability manager.
- **Lost & Found**:
  - Photos are checked by their magic bytes (JPEG/PNG/GIF/WEBP), not only by the declared type. The size check reads at most limit+1 bytes.
  - New `CLAIMED` status, an admin status selector (Open/Claimed/Resolved), a status filter, and length/format limits on form fields.
- **Academic Calendar** (`/calendar`):
  - `calendar_events` table with admin CRUD in Admin → Calendar.
  - Month view, Upcoming list and Official image view, with category filter and `.ics` export (`GET /calendar/events/export.ics`). The view is kept in the URL.
  - 21 events transcribed from the official image (`seed.seed_campus`).
- **Campus Map** (`/map`):
  - `campus_locations` table with admin CRUD in Admin → Map, search and category filter.
  - 49 seeded locations; pins are percentage positions on the existing static campus image.
  - Professor cabins and timetable rooms link to `/map?code=<building>`.
- **Dashboard** (`/`): today's classes and next class for the saved group, holidays/breaks today, upcoming events, active appointments (or open requests for faculty), notifications.
- **Routes**: `/faculty`, `/faculty/:id`, `/map`, `/appointments`, `/calendar`, `/schedule/:group`, `/societies`, `/lost-found`, `/requests`, `/admin`. Old URLs redirect: `/professors` → `/faculty`, `/campus-map` → `/map`, `/my-appointments` → `/appointments`; `/professors/:id` still works.
- **Hardening**:
  - Already existed: @thapar.edu signup check, 24 h token expiry, login/register rate limit, admin-route and route-allowlist tests, security headers.
  - Added:
    - `POST /auth/refresh`: sliding sessions capped at 7 days from login via an `auth_time` claim, with the role re-read from the DB. The frontend refreshes on load and every 30 min.
    - Startup refuses the default or a short `SECRET_KEY` when `ENVIRONMENT=production`.
    - Write rate limit of 10/min per user on Lost & Found reports and booking requests.
    - CORS limited to the methods and headers used, credentials off.
    - Range checks on availability windows; date-range and category validation on calendar and map.
- **CI**: `.github/workflows/ci.yml` runs three jobs: backend fast tests, backend slow tests (the timetable files are marked `@pytest.mark.slow`), and frontend lint + test + build.
- **Fresh clone**: README steps 1-6 were run from a clean copy on a fresh volume (see the README note). This caught two issues, now fixed or documented:
  - `seed_lost_found` needs the gitignored `demo_photos/` (documented in the README).
  - A seed test depended on that same folder (now self-contained).
- **Browser pass**: 36 student/faculty page visits at 1280 and 375, with no console errors, no 4xx/5xx and no horizontal overflow. Admin tabs were checked on the clean-copy stack. Curated screenshots are in `docs/screenshots/phase4/`.
  - Fixed along the way: tags wrapping mid-word on the dashboard; the map pin drifting off its building on phones; Accept/Decline and Export buttons overflowing at 375.
  - Base `.btn` styling added: before it, buttons outside the home page rendered as plain browser buttons.
- **Tests**:
  - Backend: 172 = 163 fast + 9 slow, all passing (28 new this phase). The fast suite takes ~10 s on a fresh DB; the slow timetable files take ~3 min.
  - Frontend: 4 `node --test` tests for the pure helpers in `src/utils/` (no new dependency). Lint has 0 errors and 2 pre-existing warnings.

### In progress
- Nothing half-done. All Phase 4 work is **uncommitted** on branch `simar`.

### Decisions to review
1. **Static map image, not an embedded map**:
   - The image is already in the repo and needs no new dependency.
   - The CSP `img-src 'self'` would block map tiles.
   - We have no lat/lng data.
   - **The image carries a "TietConnect" watermark** (third-party), so its source and licence need checking.
2. **Unpinned locations**: buildings L, AB, BC, CD, FC, LT and T have no pin yet. An admin can add one in Admin → Map. DERABASSI and DBS cabins are not matched to any location.
3. **Room → building matching**: `322, Block C` → C, `L102` → L, `LT101` → LT, `NA1(G201)` → G (`frontend/src/utils/rooms.js`).
4. **Calendar seed** was transcribed by hand from `academic-calendar.jpg`. Check it against the official calendar before relying on it.
5. **SECRET_KEY production guard** is implemented (STATUS §6 had it waiting for approval).
6. **Write rate limit** of 10/min per user is in memory, per process; it resets on restart and isn't shared across workers.
7. **CORS** `allow_credentials` is now false. Auth is a bearer header, so nothing used it.
8. **Base `.btn` style**: added at zero specificity (`:where`), so every existing button rule still wins. Visible effect: calendar, requests and admin buttons now look like the home page buttons.
9. **Frontend tests** use the built-in `node --test` on pure helpers only, with no component tests. A real runner such as Vitest would be a new dependency.

### Open questions
- **Campus Info** (`/campus-info`, not deleted):
  - Content:
    - 4 hardcoded "at a glance" cards (name; Patiala, Punjab; residential campus; student life).
    - 6 generic facility cards whose "Explore →" buttons do nothing.
    - A campus-life block linking to Societies and the Map, with placeholder "01/02/03" tiles.
  - None of it is backed by data, and the Map now covers facilities.
  - **Recommendation**: delete the page and move the one useful line (Patiala, Punjab) into the footer.
- `backend/seed/demo_photos/` is gitignored, so fresh clones can't run `seed_lost_found`. Commit the five ~135-byte placeholder PNGs, or keep it as it is?
- The DESIGN.md palette (burgundy) is not applied yet; the app still uses the old blue tokens. Which phase?
- The navbar at 1280 is cramped and cuts off links ("Found", "M…"). This predates Phase 4 and is left for Phase 5 as asked.
- The dev DB has a pending demo booking created by the browser check: `browsertest.student` → professor 1, "Browser check: project discussion".
- How should Phase 4 be split into commits?

### Exact next step
Review the decisions and open questions above, then commit Phase 4 when approved. After that, start Phase 5: regroup the navbar into Academics and Campus dropdowns plus a user menu. That also fixes the 1280px overflow.

---

## 0. Since the Phase 0 audit (Phase 0.5 + start of Phase 1)

- **Fixed**: the `alembic`/`create_all` conflict (§3 originally) — `app/main.py`'s `lifespan` no longer calls `SQLModel.metadata.create_all`; Alembic is now the sole schema authority. `alembic upgrade head` runs clean.
- **Fixed**: the `test_auth.py` dependency-override leak — scoped into the per-test `setup_database` fixture with proper teardown. Full suite now passes (70/70, including new tests added below).
- **Added**: a real `admin` role. `require_admin` dependency in `app/routers/auth.py` (alongside, not replacing, `require_developer`). `backend/seed/seed_admin.py` upserts an admin from `ADMIN_EMAIL`/`ADMIN_PASSWORD`, refuses the known dev-default pair when `ENVIRONMENT=production`. `.env.example` updated. Verified via login (`role: "admin"` in the response).
- **Done**: full professor dataset import. `Professor.official_email` is now nullable (migration `c6e0b07c604a`) to allow the 35 no-email rows in. `backend/seed/import_profs.py` imported all 413 rows from `data/profs/` (see `docs/PROFESSOR_DATA_MAPPING.md` for the mapping/conflict report and decisions — department abbreviations expanded, curated `designation`/`subjects` preserved for the original 20). Verified idempotent (re-running twice: 0 created/updated, 413 unchanged). `docker-compose.yml` now mounts `./data:/app/data:ro` into the backend container so import scripts can read it.
- Professor count went from 20 → 413; department filter now shows all 7 real departments instead of just one.
- Backend test count: 58 → 70 (added `test_seed_admin.py`, `test_import_profs.py`).
- Frontend: `Professors.jsx`/`ProfessorProfile.jsx` updated to render email conditionally now that it can be null.
- **Done**: full Societies module. `app/models/society.py` (natural key: `name`, confirmed unique across all 59 rows), migration, `SocietyRead`/`Create`/`Update`/`Page` schemas, `app/routers/societies.py` (list with search/category filter/pagination, categories, get-by-id, admin CRUD, `/societies/reimport`). `backend/seed/import_societies.py` imported all 59 rows, idempotent (verified twice: 0 created/updated, 59 unchanged). `frontend/src/pages/Societies.jsx` rewritten to call the real API (search, category filter, pagination, empty/loading/error states); new `SocietyDetail.jsx` page at `/societies/:id`.
- **Done**: pagination on both `GET /professors` and `GET /societies` (`limit`/`offset`, default 20/max 100, response shape `{items, total, limit, offset}` — this changed the professors response shape, `Professors.jsx` and its tests were updated accordingly). Added `Pagination` component shared by both pages.
- **Done**: admin CRUD. `POST`/`PATCH`/`DELETE` on both `/professors` and `/societies`, gated by `require_admin` (403 for non-admin, verified). `POST /professors/reimport` and `POST /societies/reimport` re-run the import scripts in-process and return their stats dict, verified end-to-end over HTTP with a real admin token.
- **Done**: minimal admin UI at `/admin` (`frontend/src/pages/Admin.jsx` + reusable `AdminResourcePanel.jsx`) — gated client-side (redirects non-admins), tabbed Professors/Societies, inline create/edit/delete forms, re-import buttons showing returned stats. Nav shows an "Admin" link only for `role === "admin"` or the developer account.
- Backend test count: 70 → 88 (added `test_societies.py`, admin-CRUD tests in `test_professors.py`, `test_import_societies.py`; added `admin_headers`/`sample_societies` fixtures to `conftest.py`).
- **Caveat**: full visual/browser verification of the new frontend pages was blocked by this session's permission classifier (unrelated to this work — it flagged an earlier, unrelated skill clone). Verified instead via: `npm run build` (clean), `eslint` (clean) on every new/changed frontend file, and direct HTTP exercise of every new backend endpoint (create/update/delete/reimport, 401/403 gating) with curl. The actual rendered pages have not been eyeballed in a browser yet — recommend a manual click-through before considering Phase 1 fully done.
- **Not done yet from Phase 1's original ask**: `bio`/`accepting_students` columns (explicitly deferred per your decision), re-import UI for anything beyond the two datasets already built.

## 6. Post-Phase-1 hardening pass (Steps 1-4 of your follow-up request)

- **Skills inventory**: `docs/SKILLS_PLAN.md`. `security-review`/`code-review` used for the auth audit; Playwright (host-installed, not a Skill) used for real browser screenshots; `xlsx`/`chrome-browser` skills exist on disk in `~/.claude/skills/synced` but aren't exposed to the Skill tool this session — flagged, not invoked.
- **Phase 1 browser verification**: `docs/screenshots/phase1/` (32 screenshots, 1280px + 375px, login through full admin CRUD + re-import). Found and fixed 4 real bugs this surfaced: (1) the admin account couldn't log in at all — no "Admin Login" portal existed and the backend rejected admin credentials submitted via Student/Faculty login; (2) switching Admin-panel tabs didn't reload data (React reused the same component instance across tabs — Societies tab silently showed stale Professor data); (3) "+ Add Societie" button mislabeled (naive `.slice(0,-1)` pluralization); (4) client-side route navigation never scrolled to top anywhere in the app (pre-existing, app-wide, not new). All fixed and covered by a new backend test (`test_admin_can_login_through_either_portal`) plus re-verified screenshots.
- **Fresh-clone reproducibility**: confirmed via real `docker compose down -v` + full rebuild + migrate + seed (all 5 scripts) + test run, zero manual steps. Exact sequence now in `README.md` (§5-6).
- **Git hygiene**: branch `simar`, tracks `origin/simar`. `.env` never tracked, only `.env.example` committed, confirmed via full history scan. **All of Phase 0.5/Phase 1/this hardening pass is currently uncommitted** (`simar`'s HEAD is identical to `origin/dev` — zero commits for any of this session's work) — flagged for you to decide on commit grouping; not committed without being asked.
- **Auth audit**: HS256 pinned (decode restricts to exactly that algorithm — no alg-confusion risk), expiry enforced (`exp` always set, verified by default), signature comparison is constant-time (`hmac.compare_digest`, confirmed in the installed `python-jose` build), password hashing is `pbkdf2_sha256` at 29000 rounds (passlib's current default) with bcrypt fallback — all sound. **One real weakness**: `SECRET_KEY` has a hardcoded default (`backend/app/core/config.py`) with no production guard — if unset in a real deployment, the app would silently sign tokens with a secret that's sitting in the public repo. Proposed fix is small (a startup check refusing the default in production, same pattern as `seed_admin.py` already uses) — not a library swap, since the actual crypto (`python-jose`, `passlib`) is already sound. Waiting for your OK before implementing.
- **Admin-route protection test**: `backend/tests/test_admin_route_protection.py` — walks the live FastAPI dependency graph (not a hand-maintained list) to find every mutating route gated by `require_admin`, asserts 401 (no token) and 403 (student token) on each. All passed first run.
- **Professor data quality**: `docs/DATA_QUALITY.md`. 35/413 missing email, 48/413 missing cabin (Humanities & Social Sciences is at 0% cabin coverage — the whole department, not scattered gaps), 0 true duplicate names. Found 2 malformed emails and one planted test record (`id 413, "Test Faculty"`, fake bio, Gmail address) live in the real directory — flagged for your call, not deleted (re-importing would just recreate it; the fix belongs at the import-filter or source-file level).
- **Timetable structure report**: `docs/TIMETABLE_STRUCTURE.md`. Decoded `3RD YEAR B` in full (including the reference group `3X14`) plus spot-checked `3RD YEAR A`/`FIRST YEAR A`. Three hand-decoded sample cells included. Key findings: tutorial-numeric and practical-alpha codes at the same 2-column pair name the *same* group (not nested); period count varies per block (11-14 seen); no course-name or faculty-initials legend exists anywhere in the workbook; electives are inferred from slash-separated cells (no explicit marker). Five open ambiguities listed. **Stopped at the checkpoint — parser not started, waiting for approval.**
- **Phase 3 roadmap note**: added to `docs/ROADMAP.md` — proposed dual fallback (admin manual link + admin-manages-on-behalf-of) for the 35 no-email professors, since the email-invite/claim flow structurally can't reach them.

## 1. Detected stack

The root `README.md`'s "Tech Stack" table matches the code exactly — no drift found.

| Layer | Technology (confirmed in code) |
|---|---|
| Frontend | React 19 + Vite 8, plain CSS, `react-router-dom` v6. No UI framework, no state lib beyond React context. |
| Backend | FastAPI 0.111, SQLModel 0.0.18 (on SQLAlchemy 2.0.30), Uvicorn, Pydantic v2 / pydantic-settings |
| DB / migrations | PostgreSQL 16, Alembic 1.13 |
| Auth | Hand-rolled JWT (`python-jose`, HS256) + Passlib (`pbkdf2_sha256`/bcrypt). No OAuth/session lib. |
| Validation | Pydantic v2 schemas (`app/schemas/*`) plus hand-written regex/sanitizer layer in `app/core/security.py` |
| Test tooling | Backend: `pytest` + FastAPI `TestClient`. Frontend: **none** (no test runner in `package.json`, no test files) |
| DevOps | Docker Compose (`db` / `backend` / `frontend` services), no CI (`.github/` doesn't exist) |

### How to run it

```bash
cp backend/.env.example backend/.env      # fill in local dev values, see README
cp frontend/.env.example frontend/.env
docker compose up --build
docker compose exec backend alembic upgrade head   # see §4 — currently broken on this checkout
docker compose exec backend python -m seed.seed_professors
docker compose exec backend python -m seed.seed_lost_found
```
- Frontend: http://localhost:5173 — Backend: http://localhost:8000 (docs at `/docs`) — DB: `localhost:5432`
- Tests: `docker compose exec backend pytest` (see §4 — full suite currently fails, per-file is fine)

## 2. Module / cross-cutting status

| Area | Status | Notes / files |
|---|---|---|
| **Auth & roles** | Partial | JWT register/login/me work (`backend/app/routers/auth.py`). Roles are just a free `role: str` column (`student`/`faculty`/`developer`) — **no `admin` role exists anywhere**, backend or frontend. `require_developer` is the only privilege gate, and it's hardcoded to the single seeded developer account, not a real admin system. |
| **Admin panel** | Missing | No admin routes, no admin UI, no admin-only pages. Nothing in the spec's "Admin CRUD / re-import / overview" asks exists yet. |
| **Professor Directory** | Done (read-only) | Model, migration, router, schema, and a fully wired frontend (`Professors.jsx`, `ProfessorProfile.jsx`) with search + department filter, backed by the real API. No create/update/delete API, no pagination, no appointment booking. |
| **Lost & Found** | Partial | Full CRUD-ish API incl. photo upload (`app/routers/lost_found.py`, `app/core/storage.py`) and a complete frontend (list/detail/create). `PATCH status` and `DELETE` exist but are either unauthenticated or developer-only — no reporter-owned moderation, no "claimed" UI control. |
| **Societies** | Missing (UI shell only) | `frontend/src/pages/Societies.jsx` is a hardcoded array of 6 fake societies with client-side search/filter. No model, no migration, no router, no detail page, zero connection to `data/society/`. |
| **Academic Calendar** | Missing (UI shell only) | `Calendar.jsx` just displays a static image (`assets/academic-calendar.jpg`). No events model, no admin management. |
| **Campus Map** | Missing (UI shell only) | `CampusMap.jsx` has 6 hardcoded locations and a static image. No searchable data, no link to professor cabins/classrooms. |
| **Weekly timetable / subgroups** | Missing entirely | No route, no page, no model, no mention anywhere in frontend or backend. `data/timetable/` has the raw Excel only (see §3). |
| **Professor appointment booking** | Missing entirely | Not in spec originally, nothing built. No availability/booking model. |
| **Personal dashboard** | Missing | `Home.jsx` is a static marketing landing page (hero + links), not a personalized/logged-in dashboard. |
| **DB models + migrations** | Partial, **one broken migration** | 3 tables modeled (`Professor`, `LostFoundReport`, `User`) with 3 Alembic revisions. See §4 — the `add_user_table` migration currently fails with `DuplicateTable` on a fresh-ish DB because `app/main.py`'s `lifespan` calls `SQLModel.metadata.create_all(engine)` on every startup, which creates `users` before Alembic ever runs. `alembic_version` is stuck at the pre-`users` revision. |
| **Seed data** | Done, for what exists | `backend/seed/seed_professors.py` and `seed_lost_found.py` are idempotent, upsert-by-natural-key, well-documented (`backend/seed/README.md`). Only 20 professor records seeded (not the 413 in `data/profs/`) and 10 fictional Lost & Found demo rows. Developer account auto-seeded on every backend startup (`seed_developer_account`, called from `main.py` lifespan). |
| **Tests** | Partial, **one cross-file isolation bug** | 58 backend tests total. Every file passes 100% in isolation. Running the full suite (`pytest` with no args) gives **22 failed / 36 passed** — see §4 for root cause. No frontend tests exist at all. |
| **Env / config** | Done | `backend/.env.example` and `frontend/.env.example` exist, both committed with blank values (correct — no secrets leaked); `.env` is gitignored on both sides. `app/core/config.py` has sane dev defaults. |
| **Docker / README** | Done | `docker-compose.yml` works as documented. README is detailed and accurate (branch workflow, setup, troubleshooting). |
| **CI** | Missing | No `.github/workflows/`. |
| **Dead code** | — | `frontend/UNI_CAMPUS_Multipage_Website/` is a static-HTML prototype of the site, not wired into the Vite build or referenced anywhere in `src/`. Not part of the shipped app — flagging in case it was meant to be removed. |

## 3. What actually happened when run (today)

- **Docker**: not available in this WSL distro at session start (`docker: command not found`) — Docker Desktop's WSL integration wasn't enabled for this distro. User enabled it mid-session; retried successfully afterward.
- `docker compose up -d --build`: all 3 containers came up healthy (`campus_db`, `campus_backend`, `campus_frontend`). This repo had clearly been run before — the Postgres volume already had data in it (professors, 200+ lost & found rows beyond the 10 demo ones) and containers showed "2 months ago" creation timestamps.
- `GET /health` → `{"status":"ok","database":"ok"}`. `GET /` → `{"message":"UCMS API is running"}`. Frontend → HTTP 200 at `/`.
- `GET /professors`, `/professors/departments`, `/lost-found/reports`, `POST /auth/login` (dev account) → all **200**, correct-looking JSON.
- `docker compose exec backend alembic upgrade head` → **fails**:
  ```
  psycopg2.errors.DuplicateTable: relation "users" already exists
  ```
  Root cause confirmed by inspection: `alembic_version` in the DB is at `2ce4b581d94b` (the revision *before* `add_user_table`), but a `users` table already exists — created by `SQLModel.metadata.create_all(engine)` in `app/main.py`'s `lifespan`, which runs on every backend startup, race-ahead of Alembic. The `add_user_table` migration has therefore never successfully run and permanently fails with `alembic upgrade head` as-is. **This blocks Phase 1+ from relying on `alembic upgrade head` as a clean bootstrap step until fixed** (e.g. by removing `create_all` from the app lifespan, or stamping/aligning versions).
- `docker compose exec backend python -m seed.seed_professors` / `seed.seed_lost_found` → ran cleanly (0 created / 0 updated, all rows already present from a prior run — confirms idempotency works).
- `docker compose exec backend pytest -q` → **22 failed, 36 passed**. Root cause confirmed by bisection (ran `test_auth.py` alone: 18/18 pass; `test_lost_found.py` alone: 18/18 pass; `test_professors.py` alone: 9/9 pass; `test_auth.py` + `test_lost_found.py` together: 14 of 18 `test_lost_found` tests fail):
  - `backend/tests/test_auth.py` does `app.dependency_overrides[get_session] = override_get_session` at **module import time** (top-level statement, not inside a fixture/teardown), pointing the whole app at a SQLite `StaticPool` test engine.
  - Its `setup_database` autouse fixture creates/drops tables on that SQLite engine, but that fixture is local to `test_auth.py` — it does **not** apply to other test files.
  - Because pytest collects and imports all test modules in one process, once `test_auth.py` is imported, the override is active for the **rest of the pytest session**. After `test_auth.py`'s last test tears down (`SQLModel.metadata.drop_all(test_engine)`), the SQLite tables are gone — but the override is still active — so every subsequent test file (`test_lost_found.py`, `test_professors.py`, run after `test_auth.py` in default alphabetical collection order) hits a dropped/table-less SQLite DB instead of the real Postgres DB, and every DB operation 500s.
  - `test_seed_professors.py` / `test_seed_lost_found.py` are unaffected because they talk to the real `engine` directly, not through the overridden FastAPI dependency.
  - Fix (not applied yet, per "change nothing" in Phase 0): give `test_auth.py`'s override + its table create/drop proper fixture scoping with teardown (e.g. `yield` then `del app.dependency_overrides[get_session]`), or move both into a shared `conftest.py` fixture applied consistently across files.

## 4. Data inventory — `data/`

| Folder | Files | Format notes |
|---|---|---|
| `data/profs/` | `snaplocate_faculty_directory.{csv,json,xlsx}` | CSV (82.6 KB) and XLSX (97.5 KB) are **byte-for-byte identical data**, both 413 rows × 14 cols — this is the deduplicated set. JSON (217.5 KB) is a wrapper object `{source, record_count_raw: 418, record_count_deduplicated: 413, deduplication_rule: "normalized full_name + department; first occurrence retained", data: [...]}` — `data` is the same 413-row set (same columns: `full_name, dept, designation, email, teacher_code, cabin_room, cabin_building, bio, research_interests, accepting_students, citations, is_verified, is_legacy, id`), plus the JSON alone also carries the raw/dedup counts and rule as metadata not present in CSV/XLSX. |
| `data/society/` | `snaplocate_societies_directory.{csv,json,xlsx}` | Same pattern: CSV (34.4 KB) and XLSX (36.1 KB) identical, 59 rows × 12 cols. JSON (50.5 KB) wraps the same 59 rows (`record_count_raw: 59`, i.e. no dupes removed) plus metadata. Columns: `name, category, description, email_id, website_link, member_count, presidents, vice_presidents, is_legacy, id, logo_img, cover_url`. |
| `data/timetable/` | `TIME TABLE JULYTODEC2026.xlsx` (1.8 MB) + a stray `*.xlsx:Zone.Identifier` (25 bytes, a Windows download-metadata sidecar file, not real data — safe to ignore/delete) | 9 sheets, one per year/section (`FIRST YEAR A/B`, `2ND YEAR A/B`, `3RD YEAR A/B`, `4TH YEAR A/B`, `PG TIME TABLE`). Each sheet is large (≈375–379 rows × 93–152 cols) and heavily merged (2,500–5,600 merged-cell ranges per sheet) — a full layout/legend reverse-engineering pass is explicitly **Phase 2 work**, not done here per the brief ("inspect the Excel... before building on assumptions" belongs to Phase 2). |

None of this data has a backend home yet: `data/profs/` (413 real records) is **not** the same as the 20 professors currently seeded in `backend/seed/professors.json` — the seed file is a hand-picked subset, not derived from this dataset. `data/society/` and `data/timetable/` have no corresponding model/table/seed script at all.

## 5. Headline takeaways

- Auth, Professors, and Lost & Found are real, working, API-backed features. Societies, Calendar, Campus Map are static mockups with zero backend wiring. Timetable, booking, dashboard, and admin don't exist yet.
- Two concrete bugs found and reproduced (not fixed, per "change nothing"): the Alembic/`create_all` migration conflict (§3) and the test-isolation leak in `test_auth.py` (§3). Both should likely be fixed early in Phase 1/4 since they'll keep tripping up future migrations and CI.
- No `admin` role exists anywhere — the spec's "Admin CRUD" / "admin overview" asks for Phases 1–4 need a real role added, not just reusing the single developer account.
- Large gap between README's polish and actual module coverage: 3 of 7 spec modules (+dashboard) are not started.
