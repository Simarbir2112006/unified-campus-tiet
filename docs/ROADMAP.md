# UCMS — Roadmap

Adjusted from the original brief based on the Phase 0 audit (`docs/STATUS.md`). Stack stays as-is throughout: React/Vite, FastAPI, SQLModel, Alembic, PostgreSQL, hand-rolled JWT, pytest.

## Session handoff (2026-12-03)
- **Done**: Phases 0 to 4. Phase 4 (calendar, map, dashboard, Lost & Found upgrades, hardening, CI) is uncommitted on `simar`, waiting for review.
- **In progress**: nothing.
- **Decisions and open questions**: see "Session handoff" in `docs/STATUS.md`. The main ones: the static map image (third-party watermark), the hand-transcribed calendar seed, the Campus Info recommendation (delete, location line to the footer) and when to apply the DESIGN.md palette.
- **Exact next step**: commit Phase 4 once reviewed, then Phase 5 (navbar regroup).

## Phase 0 — Audit ✅ done
See `docs/STATUS.md`.

## Phase 0.5 — Two fixes to do *before* building on top of this (new, small) ✅ done
Both are pre-existing bugs discovered during the audit, not new work — doing them first avoids building Phase 1+ on a broken foundation.
1. **Alembic vs `create_all` conflict.** `app/main.py`'s `lifespan` calls `SQLModel.metadata.create_all(engine)` on every startup, which races ahead of Alembic and leaves `alembic_version` permanently behind (`alembic upgrade head` currently fails with `DuplicateTable`). Fix: drop the `create_all` call from `lifespan` (Alembic should be the only schema authority) and align `alembic_version` on existing dev DBs. Every future schema change in this roadmap needs a real migration to land cleanly, so this needs to be sorted first.
2. **Test isolation leak.** `backend/tests/test_auth.py` sets `app.dependency_overrides[get_session]` at module import time with no teardown, which breaks `test_lost_found.py`/`test_professors.py` when the full suite runs together (22/58 fail). Fix: scope the override and the SQLite create/drop into a properly torn-down fixture (ideally shared via `conftest.py` so new test files don't repeat the same mistake).

Also needs a decision before Phase 1 touches auth: **introduce a real `admin` role.** Right now the only privilege level is the single hardcoded developer account (`is_developer`). Phase 1's "Admin CRUD" and Phase 3/4's admin asks need an actual role, not a reuse of the dev backdoor. Proposed default: add `"admin"` as a valid `role` value, gate new admin endpoints with a `require_role("admin")` dependency alongside (not replacing) `require_developer`, and seed one admin via the `ADMIN_EMAIL`/`ADMIN_PASSWORD` env vars as the brief specifies. Flagging this as a default I'll proceed with unless you want it done differently.

## Phase 1 — Datasets populate the site ✅ done
Scope confirmed from the data inventory (`STATUS.md` §4):
- **Professors**: primary-source and field-mapping conflicts exist between `data/profs/` (413 real SnapLocate records) and the current hand-picked `backend/seed/professors.json` (20 records) — e.g. dataset splits `cabin_room`/`cabin_building`, model has one `cabin` field; dataset has `teacher_code`, `bio`, `research_interests`, `accepting_students`, `citations`, `is_verified` with no model equivalent; model's `subjects` has no direct dataset counterpart (`research_interests` is the closest). I'll bring you the full field-mapping table and conflict list before writing the migration/import script, as instructed — not deciding unilaterally.
- **Societies**: no model exists yet at all. `data/society/` (59 records, fields: `name, category, description, email_id, website_link, member_count, presidents, vice_presidents, is_legacy, id, logo_img, cover_url`) needs a new `Society` model + migration before any import. The current `Societies.jsx` page (6 hardcoded fake societies) gets replaced with an API-backed page.
- Build idempotent `--dry-run`-capable import scripts (upsert by natural key, title/whitespace normalization, dedupe, rejected-rows CSV), per the brief.
- Frontend: Faculty directory and Societies pages wired to real API with search/filter/pagination/empty-states; admin CRUD + re-import (gated by the new `admin` role from Phase 0.5).

## Phase 2 — Weekly timetable from Excel ✅ done
Nothing exists yet (no model, router, page). As specified in the brief: first produce a structure report on `data/timetable/TIME TABLE JULYTODEC2026.xlsx` (9 sheets, one per year/section, 93–152 cols × 375–379 rows each, 2,500–5,600 merged cell ranges per sheet — confirmed in the audit but not yet decoded) before writing the parser. Then: standalone parser module + tests against the real file, normalized schema (`groups`, `courses`, `timetable_entries`, `elective_options`), admin upload/diff/publish flow, group-lookup API, and the grid/mobile UI per `docs/reference/timetable-3X14-20261203.png` (already present in the repo).

## Phase 3 — Professor appointment booking ✅ done (follow-ups finished in Phase 4)
Nothing exists yet. As specified in the brief, with one dependency surfaced by the audit: booking needs professor **accounts**, but today a `Professor` row and a `User` row are entirely unrelated (no link). This phase needs to add that link (claim-by-email-invite, as the brief already proposes) as its first step before availability/booking models can reference "the logged-in professor."

**No-email fallback (new, confirmed by `docs/DATA_QUALITY.md`):** 35 of 413 professors (8.5%) have no email at all, so the email-invite/claim flow structurally cannot reach them — this isn't an edge case, it's a fixed chunk of the directory. Proposed fallback, to pick one before building the claim flow:
- **Option A — admin manual link**: admin picks a `Professor` row and an existing (or newly invited) `User` account and links them directly, bypassing the email-invite step entirely. Needed anyway for professors whose listed email is personal/non-`@thapar.edu` (16 more rows, see `docs/DATA_QUALITY.md`) since inviting to a Gmail address to claim an `@thapar.edu`-gated account is awkward.
- **Option B — admin manages on their behalf**: for professors with no account at all (claimed or not), admin sets their availability windows directly against the `Professor` row, no `User` required; booking requests route to admin/the department instead of a professor inbox. Needed as a permanent fallback for professors who simply never claim their account, not just the no-email ones.
Recommend building **both** — Option A as the primary claim path (also fixes the non-`@thapar.edu`-email cases), Option B as the always-available fallback for anyone (no-email or not) who hasn't linked an account yet, so the booking feature doesn't have an 8%+ dead zone in the directory.

## Phase 4 — Remaining modules and hardening ✅ done, uncommitted, awaiting review
Confirmed scope from the audit: Academic Calendar and Campus Map are currently static image/hardcoded-array mockups with zero backend — both need real models + admin management, not just a wiring pass. Lost & Found needs reporter-owned moderation (currently moderation is developer-only) and a "claimed" status in the UI. Dashboard doesn't exist — `Home.jsx` is a marketing page, not a personalized view; building the real dashboard is new work, not a tweak. Also: no CI exists yet (`.github/workflows/` to be added), no frontend test tooling exists yet (will need to pick one — not specified in the brief, will ask before adding a new dependency).

## Phase 5 — Navigation (next)
Regroup the navbar into Academics and Campus dropdowns plus a user menu. Routes stay as they are (`/schedule/:group`, `/faculty`, `/societies`, `/lost-found`, `/calendar`, `/map`, `/appointments`, `/requests`, `/admin`). This also fixes the current 1280px overflow, where links are cut off.

---

## Summary for you (Phase 0, kept for history)

**What works today:** Auth (register/login/me, @thapar.edu-restricted), Professor Directory (read + search/filter), Lost & Found (full CRUD incl. photo upload) — all three have real API-backed frontend pages. Docker Compose, README, and dev seed data for these two modules all work as documented.

**What's untested / broken:**
- `alembic upgrade head` currently fails on this checkout (`DuplicateTable: users`) — root cause is `create_all` in `app/main.py` racing ahead of Alembic. Not fixed yet (Phase 0 = audit only); proposed fix is Phase 0.5 above.
- Running the full backend test suite fails (22/58) due to a test-isolation bug in `test_auth.py` leaking a dependency override into other test files. Every file passes alone. Fix proposed in Phase 0.5.
- No frontend tests exist at all (nothing to run).

**Assumptions / defaults I'm proceeding with unless you object:**
- Adding a real `admin` role (alongside, not replacing, the existing developer backdoor) before Phase 1's admin-CRUD work, seeded via `ADMIN_EMAIL`/`ADMIN_PASSWORD` as the brief specifies.
- Fixing the two Phase 0.5 bugs before starting Phase 1, since Phase 1+ depends on migrations and tests actually working.
- `frontend/UNI_CAMPUS_Multipage_Website/` (an unused static-HTML prototype, confirmed not referenced by the Vite build) — leaving it alone for now since deleting things needs your explicit approval; flagging in case you want it removed.

**Real questions for you before Phase 1 starts:**
1. For Professors — is `data/profs/` (413 real SnapLocate records) meant to **replace** the current curated 20-record `backend/seed/professors.json`, or merge with it (and if merge, which source wins on conflicts)? I'll bring the full field-mapping/conflict table either way, but want to confirm intent first since 413 vs. 20 is a big jump in scope (e.g. do we trust unverified `is_verified: false` rows?).
2. OK to add the `admin` role now (Phase 0.5) rather than waiting, given Phase 1 already needs it for admin CRUD?
3. Any objection to fixing the two Phase 0.5 bugs (migration conflict, test leak) before Phase 1, or would you rather I leave them and work around them for now?
