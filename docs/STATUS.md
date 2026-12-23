# UCMS — Status

_Last updated: 2026-12-23. This document reflects what was actually run and observed, not assumptions._

## Session handoff (2026-12-23): live check and footer link

### Done
- The footer links to the GitHub repository (`REPO_URL` in `brand.js`).
- `a727550` is on `simar` and `dev`; its test, lint and build jobs pass. The live API runs the new code. Guest login three times in a row and the main guest pages work on the live site.

### Open questions
- `ucms-tiet.vercel.app` still served the previous frontend build after that push, although Vercel reports a finished deployment for the commit (its feedback link names the `simar` preview). Check which deployment is Production in the Vercel dashboard.
- A Cloudflare "Workers Builds" check fails on every commit since at least 2026-12-05. Nothing in this repo uses it.

### Exact next step
Push `simar` and `dev`, then check that an unknown address on the live site shows the 3D page.

## Session handoff (2026-12-23): 3D 404 page

On `simar`, frontend only, no new dependency.

### Done
- `pages/NotFound.jsx` shows a miniature red-stone campus whose buildings spell 404. A map pin follows the pointer and lights the windows near it. `components/account/campusModel.js` is plain WebGL2: it reads its colours from the DESIGN.md tokens and draws only while something moves.
- Reduced motion shows the finished model without the opening animation or camera tilt; without WebGL2 a plain "404" is shown.
- `styles/ui.css` uses `@theme static`, so every colour token is available to the model.

### Verified
- Headless Chrome at 1280px and 375px, reduced motion, no WebGL2, leaving the page; one mesh test. Not checked on a real phone or in Safari.

### Exact next step
Push `simar`, fast-forward `dev`, then open any unknown address on the live site.

## Session handoff (2026-12-23): project-wide bug audit

On `simar`. No migration, no new dependency, no config change.

### Done
- **Guest login:** the sign-in page keeps asking `GET /auth/guest-status` until the API answers (one failed request used to hide "Continue as guest" until a reload) and shows the "Waking up the server" hint meanwhile. A late 401 from an earlier session no longer ends the new one. Tabs follow the shared session through the `storage` event, so an old tab's expiry timer can't sign out a newer session.
- **Sessions (all users):** any 401 returns to sign-in with "Your session ended"; a backend outage during a reload no longer signs people out.
- **Passwords:** `#` and `--` are accepted (the injection scan no longer covers passwords, which are only hashed), and the sign-in form no longer trims them.
- **Booking:** no duplicate or overlapping slots, full days are hidden, a slot must end inside its window, accepting an overlapping proposal is refused, times without a timezone get 422, notifications show IST times, auto-confirmed bookings say "Appointment confirmed".
- **Admin:** linking an admin to a professor keeps the admin role; a professor already linked can't be silently relinked; duplicate email/name edits, deleting a professor with bookings, a bad `.xlsx` and an unknown status filter return 400/422 instead of 500; timetable upload no longer blocks other requests.
- **Lost & Found:** guests no longer receive a reporter's name or phone number from the API; the default date is the local day, not the UTC day.
- **UI:** older search responses can't overwrite newer ones; switching appointments from a notification shows the right one; validation messages show instead of "status 422".

### Verified
- Backend 330 tests pass on throwaway PostgreSQL copies (320 fast, 10 slow). Frontend 45 tests pass, lint 0 errors (2 old warnings), build passes.
- Browser (local, headless): guest sign-in four times in a row on desktop and mobile, failed and slow status check, late 401, two tabs, expiry, outage on reload; student sign-in, booking, appointment detail, Lost & Found.

### Decisions made
- Guests don't see Lost & Found contact details, because anyone on the internet can be a guest.

### Open questions
- On Render the per-IP limits (15 a minute for sign-in and for guests) are probably shared by all visitors; see the 2026-12-05 guest handoff.
- The "today" card uses the device's clock, not IST. An admin cancelling an appointment notifies only the student.

### Exact next step
Review, commit, deploy `dev`, then try guest login twice on the live site.

## Session handoff (2026-12-05): per-user saved state, local-time greeting, favicon

Uncommitted on `simar`, frontend only.

### Done
- **Saved state:** `lib/userStorage.js` scopes saved values to `ucms:<userId>:<name>`. Guests use an in-memory map only and never touch storage. `logout()` (which guest expiry and 401 also call) runs `clearSaved()`. The old unscoped `ucms_timetable_group` is never read and is deleted on first load. Used by Home, Timetable, BookingCard and SlotPicker.
- **Greeting:** `lib/greeting.js` (`greetingForHour`, `useHour`) uses the device's local hour, rechecked every minute and on focus. Replaces the old `greeting()` in `utils/today.js`.
- **Favicon:** icons generated from the cropped "ti" mark of `src/assets/thapar-logo.png` on cream; `index.html` updated, theme-color `#800020`. Removed the Vite `favicon.svg` and unused `src/assets/vite.svg`.
- **Verified:** 44 tests pass, lint 0 errors (2 old warnings), build passes with an HTTPS `VITE_API_URL`.

### Open questions
- `public/icons.svg` is unreferenced (left alone). The logo is raster, so there is no SVG icon.
- Not checked in a browser: rendered guest timetable page, tab icon.

### Exact next step
Review in a browser (sign in as a student, then a guest, on the same browser), then commit.

## Session handoff (2026-12-05): read-only guest login

Uncommitted on `simar`. No migration: the guest is a plain `users` row with role `"guest"`.

### Done
- **Backend:** `ALLOW_GUEST_LOGIN` (default false) and `GUEST_SESSION_MINUTES` (default 60) in `core/config.py`. `GET /auth/guest-status` and `POST /auth/guest` (404 when off; rate-limited per IP with `auth_limiter`; the count goes to stdout only) in `routers/auth.py`. The shared guest row `guest@ucms.invalid` is created on first use with a random unknown password. Admin password reset and professor link-user refuse the guest row.
- **Default-deny:** the `guests_are_read_only` middleware in `main.py` returns 403 for any guest-token request that is not GET, HEAD or OPTIONS, before routing and before the body is read. There is no allowlist, because no server-side logout exists. Admin and faculty GETs refuse guests through the existing `require_admin`, `get_own_professor` and own-professor checks; personal GETs are scoped to the guest's own id, so they come back empty.
- **Frontend:** `lib/guest.js` holds the rules (tested). The sign-in page shows "Continue as guest" when the status endpoint says it is on, and "Waking up the server…" after 3 s. `GuestBanner` (dismissed per session) and `GuestLocked` live in `components/GuestMode.jsx`. Booking shows "Sign in to book"; Lost & Found shows "Sign in to report"; elective picks are disabled. The navbar hides the bell and the account pages. `/admin`, `/requests`, `/appointments`, `/appointments/:id` and `/profile` redirect guests home. Guests never refresh their token; at expiry or on a 401 the app signs out and shows "Your guest session ended".
- **Tests:** `backend/tests/test_guest_access.py` (12 tests; the write check walks `app.routes`); `test_route_allowlist.py` lists the two new public routes; `frontend/src/lib/guest.test.js` (4).
- **Docs:** README env table and a "Guest access" section; `backend/.env.example`. `docs/README.md` is unchanged because no file was added under `docs/`.

### Verified
- Frontend: 40 tests pass, lint has 0 errors (2 old warnings), the build passes with an HTTPS `VITE_API_URL` and fails with an `http://` one.
- Backend on PostgreSQL (Docker): fast suite 305 passed, 10 deselected; slow suite 10 passed (3m51s). Guest sign-in now has its own `guest_limiter` (a test shows an exhausted guest bucket does not block `/auth/login`).
- Smoke test (flag on, second uvicorn inside the backend container, test rows deleted): guest login 200; guest POST /bookings 403; guest GET /professors 200; guest GET /admin/users 403; guest POST /admin/users/faculty 403; student register and login 200; flag off: guest-status `enabled: false`, POST /auth/guest 404. Not verified: a successful student booking (no professor in the dev DB is bookable online; the booking POST got the handler's 400, not the guest 403).

### Open questions
- On Render, `request.client.host` is probably Render's proxy rather than the visitor (uvicorn trusts `X-Forwarded-For` only from 127.0.0.1). The guest limit (15/min) is then shared by all visitors, which is stricter, not weaker; the login limiter behaves the same today. Trusting a forwarded header would need Render's exact header semantics confirmed first.
- The guest email is `guest@ucms.invalid`: a reserved domain that can never be a real address. It deliberately fails the `@thapar.edu` check, so sign-in cannot reach it. Confirm this matches "passes the app's email validation".
- The frontend tests cover the guest rules (`lib/guest.js`), not rendered components: the repo has no DOM test setup and none was added.

### Exact next step
Update WSL and start Docker Desktop. Run `docker compose exec backend pytest -m "not slow"` and expect 292 + 12 = 304 passed. Then review and commit, and set `ALLOW_GUEST_LOGIN=true` on Render to turn it on.


## Session handoff (2026-12-04): README rewrite and commit-history audit

Uncommitted on `simar`, docs only: `README.md` rewritten, `docs/README.md` (new docs index), `docs/DEPLOY_RUNBOOK.md`, this file. No application code, config, migrations or CI changed.

### Done
- **README:** rewritten from the code, lockfiles and config: live demo, features, stack versions, architecture, local setup, environment variables, seeding, tests and CI, deployment, security, limitations.
- **Runbook:** Option A now runs `seed.seed_campus`. The old line saying the migrations create the calendar events and map locations was wrong and is corrected. The data symlink note now says to remove the link afterwards.
- **Verified:** backend fast suite 292 passed and slow suite 10 passed (Docker, Python 3.11 image); frontend 36 tests, lint 0 errors and 2 warnings, build passes, and an `http://` `VITE_API_URL` makes the build fail. On a fresh PostgreSQL 16 with Python 3.12, migrations plus the production seed order gave `413 | 59 | 21 | 49 | 1 | 1`; re-running the seeds changed nothing. The live frontend and `/health` answered 200, and the live CSP matches `vercel.json`. Relative links, codespell, and scans for secrets and attribution text were all clean.
- **History audit:** one commit message, `d328d44` (the tip of `simar`, `origin/simar` and `origin/dev`), carries an assistant co-author trailer. A rewrite plan was prepared and rehearsed in a throwaway clone: the trees matched. It has not been run.

### Decisions made
- The README documents the Compose backend image (`python:3.11-slim`) as it is and says that CI and Render use 3.12. The image was not changed.

### Decisions (user, same day)
- No license file for now; the README wording stays.
- The assistant-instructions file, `docs/SKILLS_PLAN.md` and `docs/design-refs/` stay untouched.
- Fixed the stale docs: the runbook's "Push and deploy" section now follows the `simar` to `dev` fast-forward flow, `backend/seed/README.md` says `professors.json` has 20 records, and `frontend/README.md` now points to the root README.

### Open questions
- PR descriptions on GitHub were not checked: `gh` is not installed and the public API was rate-limited.

### Exact next step
Approved as one step: commit the docs, rewrite the commit messages from `e9769391` onward to remove the assistant trailer, then push `simar` and `dev` with `--force-with-lease`. After that, check the live services by hand (`/health`, admin sign-in, a booking, an upload).

## Session handoff (2026-12-04): deploy-fixes, verify merged code and prepare hosting

Branch `deploy-fixes` (local commit only; nothing pushed or deployed; nothing run against Neon, Render, Vercel or Supabase).

### Done
- **Merged code verified:** backend fast suite 292 passed three times in a row (slow suite 10 passed), frontend 36 tests, lint 0 errors (2 old warnings), production build, single Alembic head `b4e1d7a2c9f0`.
- **Merge inconsistencies fixed:** `test_hardening` still expected the old production rules (stale; production rules live in `test_production_readiness`); `/uploads/{filename}` is now a real route, so it is on the public allowlist in `test_route_allowlist`; five frontend API modules read `VITE_API_URL` directly and now use `api/base.js`; `index.html` no longer loads Inter from Google Fonts (legacy pages are gone and the inline `onload` broke the CSP).
- **CI:** frontend build sets `VITE_API_URL=https://ci.example.com`; backend jobs now use `backend/.python-version` (3.12, was 3.11). The pasted backend log was a placeholder, so the cause is inferred: the two stale tests above fail on a clean database in about the time you saw.
- **Availability timezone:** windows, blackout dates, max-per-day and the timetable clash check use Asia/Kolkata wall-clock; storage and comparisons stay UTC (`CAMPUS_TZ`, `to_campus_time` in `services/booking.py`). The editor and slot generator never double converted (the editor sends the typed time as is). Tests: `test_availability_timezone.py` (5) plus an IST clash test. Existing rows: `docs/AVAILABILITY_TZ_FIX.sql` (review only).
- **Flaky `test_admin_user_list_is_admin_only`:** not reproducible on a clean database (11 full runs, plus each file paired with it). The likeliest cause is a leftover fixture user (old role or password) from an aborted run on a reused database; `student_headers` and `admin_headers` now delete their fixture user before creating it.
- **Passwords:** bcrypt pin kept. New tests: over-long passwords return 422 on register, login and set-password; a legacy bcrypt hash verifies; the longest allowed password hashes.
- **CSP:** `frontend/vercel.json` rewritten and checked in a real browser against the production build with the headers applied: 0 violations over every route, the PNG export, popovers, the booking sheet, dialogs, toasts, admin tabs and `/uploads/` images. Reasons are in the README.
- **Hosting docs:** README (Render free-tier realities, migrations from your machine, CSP table) and `docs/DEPLOY_RUNBOOK.md` (ordered commands, Option A or B, uploads, env var names). New `seed/seed_timetable.py` so the published timetable can be imported without the admin UI.

### Decisions made
- Migrations run from your machine on Neon's direct URL, not in the Render start command.
- Option A (clean seed) is recommended over copying the local database.
- Inter was dropped; legacy-page text now falls back to the system font.

### Open questions
- Which existing availability rows used the "typed 5.5 hours early" workaround? Only you can say; the SQL needs those ids.
- Optional item 10 (a `bookable` flag on the professor list, a "Bookable online" badge, a server-side designation filter) was not started.

### Deferred: Lost & Found authorization (behaviour unchanged)
- Reports have no owner column (no `reporter_user_id`), so a reporter cannot resolve, edit or delete their own report; status change, delete and close-case are admin-only (`require_admin`).
- Any signed-in user can open any report's detail, which includes the reporter's name and contact number (a V1 privacy decision; the roll number is never returned).
- `/uploads/<filename>` is public by design. Fix later: add an owner to reports, allow owner or admin to moderate, and decide whether contact details need a reveal step.

### Exact next step
Review and commit `deploy-fixes`, then follow `docs/DEPLOY_RUNBOOK.md` from step a. After that, verify `/health`, admin login, a booking and an upload by hand on the live services.

## Session handoff (2026-12-04): Phase 5 blitz, every page on the new design system

Uncommitted on `simar` (the `demo-safe` tag is the fallback). The backend is unchanged.

### Done
- **Booking:** `components/booking/` holds `SlotPicker` (next available, 14-day strip, Morning/Afternoon/Evening chips, clash markers, radio and multi-select modes) and `BookingCard` (summary step; sticky on desktop, bottom sheet on mobile; a not-bookable card). Tests: `slots.test.js`.
- **Shared patterns:** `components/patterns/` (PageShell, PageHeader, FilterBar, ResultsGrid, ErrorState, InlineAlert, DetailLayout, DataTable and Pager, FormDialog, StatusBadge, Timeline, StatTile). The contract is in `docs/UI_PAGE_PATTERNS.md`; ownership is in `docs/UI_BLITZ_OWNERSHIP.md`.
- **Migrated:** every page: Timetable, Faculty directory and profile, My appointments, appointment detail, Requests and Availability, Calendar, Map, Societies and detail, Lost & Found and detail, Admin (all tabs), Profile, Set password, plus a new 404 page and an error boundary.
- **Retired:** GroupCombobox, BookingWidget, SlotPickerModal and Pagination were deleted. `App.css` went from 5,503 to about 30 lines (element base rules only). A full-page pixel compare on 22 routes × 2 widths was identical apart from measured noise.
- **Checks:**
  - Frontend: 36 tests pass, lint has 0 errors, the build passes and the collision check is OK.
  - Backend: fast suite 256 passed and 1 failed. The failure, `test_admin_user_list_is_admin_only`, is flaky: it passes alone, and no backend code changed.
  - E2E in a real browser, with a throwaway student that was deleted afterwards: book, faculty proposes 2 times, student accepts, then cancels.
  - axe is 0 on every page as checked by each agent at 375/768/1280. Screenshots are in `docs/screenshots/blitz/`.

### Open questions and known issues
- Availability windows are read as UTC by the backend (`services/booking.py`: `tzinfo=timezone.utc`). Students see the window "18:00-19:00" as 11:30 PM IST. Fixing it is a backend change.
- No "Bookable online" badge in the directory: the list API has no field for it.
- Designation filter is client-side, within the loaded page only.
- Lighthouse and a final full-route axe sweep were not run (skipped for time).

### Exact next step
Review and commit. Then fix the UTC availability bug in the backend.

## Session handoff (2026-12-04): Phase 5 stage 1, UI audit and foundation

Phase 5 stage 1 is uncommitted on `simar`, with nothing staged; the user commits. The backend is untouched. Stage 1 is the foundation plus three rebuilt surfaces: login and register, Home, and the navbar and footer. Every other page is still on the old CSS, now inside the new shell.

### Done
- **Audit (stage 1A)**
  - Styling: plain CSS, 2 files with 5,543 lines (`App.css` 5,504, `index.css` 39).
    - 513 hex colour literals (127 distinct), 68 `rgb()`/`rgba()`, 126 `var()` uses, 4 `!important`, 37 media queries, 19 top-level selectors defined twice.
    - 17 inline `style={{}}` objects in 5 files, and 5 hex literals in JSX.
  - Size: 17 pages and 15 components. 22 `<Route>` entries, of which 4 are redirects and 1 is the catch-all, plus `/set-password` outside the router and 7 admin tabs.
  - Screenshots: all 25 views at 375 and 1280, in `docs/screenshots/phase5-stage1/before/`.
  - axe baseline (WCAG 2.2 AA): 24 of 25 views had violations, 317 nodes in all.
    - Mostly `color-contrast`.
    - `target-size` on 18 views, from the old navbar.
    - `aria-required-parent` ×38 on Calendar, `select-name` on Faculty, `label` on Admin → Timetable.
    - Details: `before/axe-summary.json`.
  - Lighthouse baseline (production build, mobile, performance/accessibility/best practices/SEO): login 73/96/100/83, home 71/93/100/83, timetable 79/96/100/83. Raw numbers in `docs/screenshots/phase5-stage1/lighthouse.txt`.
- **Foundation (stage 1B)**, explained in `docs/UI_FOUNDATION.md`:
  - Tailwind 4.3.5 through `@tailwindcss/vite`, and shadcn/ui components on Radix, rewritten on DESIGN.md tokens. The tokens live in `src/styles/ui.css` (`@theme`), and Tailwind's default palette, sizes, fonts and shadows are removed.
  - Fraunces (optical sizes, plus italic) and DM Sans are self-hosted through `@fontsource-variable`.
  - Coexistence:
    - The old CSS sits in the lowest cascade layer, `legacy`.
    - There is no global preflight; a reset scoped to `.ui` is used instead.
    - Utilities are generated only from the files listed with `@source`.
    - `scripts/check-css-collisions.mjs` guards against shared class names.
    - Verified: legacy pages were pixel-identical after Tailwind was added, on 10 routes at two widths.
  - Components, each with all its states, at `/dev/components`; that page is dev only and confirmed absent from `dist`:
    - Inputs: Button, Field, Input, Textarea, Select, Combobox (the group-search behaviour, made generic), Checkbox, Switch.
    - Display: Badge (class types and every appointment status, each an icon plus a word), Card, Tabs, Avatar, Skeleton, Empty state, Table (with a compact admin variant and a sortable head).
    - Overlays: Dialog, Sheet, Dropdown menu, Tooltip, Toast (sonner).
  - Signature surfaces: `GrainBackground` (an inline SVG noise pattern), `FlutedGlass` (login only) and `Stipple`. They have solid fallbacks under `prefers-reduced-transparency`, lighter noise and no blur on phones, and no animated blur.
  - Motion: one entrance per page, press feedback, and a route fade (WAAPI, which keeps page state). All of it is off under reduced motion. No motion library was added.
  - Shell:
    - Navbar: logo and name; Academics (Timetable, Academic Calendar, Faculty) and Campus (Societies, Campus Map, Lost & Found) dropdowns; bell; user menu. The user menu shows My appointments, or Requests and Availability for faculty, then Profile, Admin (admins only) and Sign out.
    - Mobile: a full-height sheet with the same groups, below 768.
    - There is a skip link.
    - Footer: logo, the Patiala line and the disclaimer, over stipple.
  - Rebuilt pages:
    - Login and register: fluted glass. The ribs stay away from the form.
    - Home: a greeting, a one-line day summary, and the Today card with the next class, today's classes, rooms, badges and "Book a professor". Below it, the activity panels and an "Around campus" index.
    - The loading screen now shows a skeleton.
- **Quality**:
  - axe is clean on every touched page at 375 and 1280: login, register, register with errors, login with an error, home (student and faculty), the open menus, the mobile sheet, the dialog and the dev gallery.
  - Verification: `docs/screenshots/phase5-stage1/after/verify-results.txt`, 91/91 checks. They cover:
    - Keyboard: tab order and focus rings, the menus (open, arrow, Escape, focus return), the sheet focus trap and an Escape dialog.
    - Layout: long names at 375, 768 and 1280.
    - Preferences: reduced motion and reduced transparency.
    - Old pages: they still work inside the shell.
  - After the shell swap, axe across all 25 views is down to 13 views with violations and 247 nodes, all of it content on old pages (`after/axe-all-routes.json`).
- **Tests**:
  - Frontend: `npm test` 14 passed (new: `utils/today.test.js`, `lib/utils.test.js`); lint has 0 errors (2 pre-existing warnings); the build passes; the collision check is OK.
  - Backend: fast 257 passed, slow 10 passed.

### Bundle and performance
- **Main JS:** 356 KB → 454 KB (gzip 100 → 142 KB), after splitting the old pages into lazy chunks. Before splitting it was 548 KB (gzip 161).
- **CSS:** 68 → 123 KB (gzip 13 → 23).
- **Fonts:** 8 woff2 files, but only the Latin subsets download: about 180 KB, and the italic loads only where it is used.
- **Lighthouse after:**
  - login 70/100/100/92;
  - home 66/100/100/92;
  - timetable 68/96/100/92.
  - Accessibility and SEO went up; performance went down 3 to 11 points.
- **Causes, measured:**
  - The bigger main script: React plus Radix, sonner and tailwind-merge.
  - The brand fonts, which re-render the LCP headline.
- **Fixed on the way:**
  - The grain noise had become the LCP element as a CSS background image, so it is now inline SVG.
  - Text entrances no longer start at opacity 0.
  - The Inter `@import` no longer blocks rendering.
  - The footer moved inside Suspense, so the timetable CLS is 0.002.
- **Tried and reverted:** a font preload, because it measured as noise.

### Decisions to review
- Copy changes, with behaviour the same:
  - The tabs read "Sign in" / "Create account". The role choice is native radios ("Student"/"Faculty") with arrow keys.
  - The register button reads "Create account" (it was "Create Account & Enter System").
  - The new hero copy, and Home's "Your campus, simplified" band and badges are removed.
  - The footer link columns are removed; those links now live in the navbar.
- **The navbar follows the brief:** faculty see Requests and Availability, but no longer "My appointments" (the old navbar showed it to everyone). Home is reached through the logo, and through "Home" in the mobile sheet.
- **Availability** links to `/requests#availability`. `FacultyRequests` scrolls there once the section loads (an anchor `div` and an effect; the only change to an old page).
- **Lazy loading:** the old pages are now lazy chunks with a skeleton fallback. Routes and pages are unchanged.
- **Legacy footer rules:** the bare `footer {}` rules in `App.css` became `footer:where(.site-footer)`, with the same specificity, so they do not style the new footer.
- **Dev-gallery hooks:** a `data-force="hover|active|focus"` attribute forces those states for `/dev/components`. It adds a few selectors to production CSS.
- **The frontend-design plugin** is installed at user scope, which the user allowed mid-session. Its guidance was applied by hand this session: no tracked caps eyebrows except "Today", no `→` link arrows, no middle-dot meta strings, and the services shown as a typographic index instead of identical cards.

### Open questions
- No git tag was found at HEAD (`git tag` lists nothing), but the brief said a checkpoint was tagged.
- `docs/screenshots/phase5-stage1/` is 27 MB (11 MB before, 16 MB after). Keep all of it, or prune before committing?
- Performance: accept the current numbers for stage 1, or make a perf pass first? A perf pass would mean lazy overlays, possibly a lighter toast, and font subsetting.

### Exact next step
Wait for the user's go-ahead on stage 2. The proposed order:
1. Timetable.
2. Faculty directory and profile, with booking.
3. Appointments and Requests.
4. Calendar, map, societies, and lost & found.
5. Admin, Profile and Set password.
6. Cleanup and perf.

## Session handoff (2026-12-04): Batch 2 (faculty accounts, PNG export, timetable review file)

Batch 2 is committed in `6f3aa44` (batch 1 in `b0188bf`). Migration `b4e1d7a2c9f0` is applied to the dev DB.

### Done
- **Admin-created faculty accounts**
  - Endpoints:
    - `POST /admin/users/faculty` creates a faculty-role account linked to a professor (by user id). It bypasses the self-signup email rules but needs a valid @thapar.edu address; a missing or malformed listed email must be replaced.
    - `POST /admin/users/{id}/reset-password` works for any user.
    - `POST /auth/set-password` is public; the token is the credential.
  - Code: `backend/app/services/accounts.py`, `backend/app/models/account.py`.
  - Tokens: 32 random bytes, stored as SHA-256 only, valid 72 hours, single-use. Issuing a new link voids older unused ones. Wrong, used and expired tokens get one identical 400. A too-short password does not use up the link.
  - The link is `/set-password#<token>`. The token sits in the URL fragment, so it never reaches server or proxy logs, and the page removes it from the address bar on load.
  - Rate limits: create and reset use the per-admin write limit (10/min); set-password uses the per-IP auth limit.
  - Audit: table `account_events` (actor, target, action, time). Its foreign keys are SET NULL so records outlive deleted accounts; tokens cascade.
  - Email stays the `EmailNotifier` stub. It now logs recipient, subject and body length, never the body, because the body holds the link.
  - UI: Admin → Users has a "Create faculty account" panel and "Reset password" on every row. A professor's page has "Create faculty account" for admins. The link is shown once with Copy and Done. The new `/set-password` page signs the user in and opens Requests.
- **Download PNG** (`html-to-image` 1.11.13, the one approved dependency, loaded only on click). A clone is laid out off-screen at 1200px, so the PNG (2400px wide) is always the full week grid with the group code and generation date, from desktop or mobile. Save as PDF is unchanged.
- **Timetable review file**: `docs/TIMETABLE_REVIEW.csv`, regenerated with `docker compose exec -T backend python -m seed.timetable_review > docs/TIMETABLE_REVIEW.csv`. It has 1,769 rows:
  - 81 initials-after-lecture sessions;
  - the 200-minute UCS301P lab (2C21 Wednesday);
  - 396 elective cells continued by `LAB` (1,687 option rows).

  Columns: case, group, day, start, end, course, parser decision, cell text, next cells seen. The constant `LECTURE_INITIALS_EXTEND` in `timetable_parser.py` flips the initials rule. When it is False, the initials become the lecture's faculty and the lecture keeps 1 period. Parser output is otherwise unchanged (15,014 entries, same durations).
- **Tests**:
  - Backend: fast 257 passed (13 new in `tests/test_faculty_accounts.py`, 3 new duration/review tests); slow 10 passed (run once at the end).
  - Frontend: `npm test` 11/11, eslint 0 errors (2 old warnings), build OK.
  - Browser: 34/34 at 1280 and 375. Screenshots and PNG downloads are in `docs/screenshots/batch2/`, with the link field masked.
  - The throwaway professors and accounts were deleted afterwards (users, professors, tokens, their audit rows). No password or token was written to any file.

### Decisions to review
1. The create endpoint also calls the email stub with the link, so when real email lands the faculty member gets it directly as well as from the admin.
2. A reset does not lock the account: the old password keeps working until the link is used.
3. An admin can reset any account, including other admins.
4. The new account's name is the professor record's name as listed (e.g. "Dr. …"); it is not run through the signup name rules.
5. Throwaway browser data was deleted together with its audit rows. Real audit rows are never deleted by the app.

### Open questions
- Should a set-password link also be offered when linking an existing account (today linking needs no password change)?
- Is the initials-after-lecture rule right? The team can review the CSV and flip `LECTURE_INITIALS_EXTEND`.

### Exact next step
Review the decisions above and approve committing batch 2 (batch 1 is already committed as `b0188bf`). Then E12 (Brave), then Phase 5 (navbar).

## Session handoff (2026-12-04): Backlog batch 1 (A to F)

Everything below is uncommitted on `simar`. Nothing is staged.

### Done
- **A1 cabin "Block L" → "CSED"**: `data/overrides/professors.json` is applied by `backend/seed/import_profs.py` as a whole-word replace in the cabin text; the source CSV is untouched. The literal "L block" appears 0 times. The source has 179 rows with `cabin_building = L`, shown as "…, Block L" (by department: CSED 144, ECED 12, DEIE 11, Mathematics 10, Physics 2). Example: "212, Block L" → "212, CSED". No other field contains it. Re-import: 0 "Block L" left, 179 cabins end ", CSED", and a second run changes 0 rows. `buildingCode` now reads a trailing word ("212, CSED" → CSED), so the cabins link to the CSED map pin.
- **A2**: Ms. Komal Bharti (id 240) is now "Assistant Professor - I" through the same overrides file (matched on her email). Not changed: "Assistant Professor (C-II)" ×6 other professors and "Assistant Professor (C-II) (Research)" ×2. No "(C-I)" designations exist. The "(Contractual-I/II)" family is separate and untouched.
- **B3 durations from the workbook** (`backend/app/services/timetable_parser.py`):
  - A session continues into the next period on any of these: a `LAB` marker in the next course row (faculty in the detail row below it), faculty initials alone, a vertical merge, or the same text repeated. `(Upto HH:MM)` ends one option early.
  - Entries by duration: 50 min 9,513; 100 min 5,500; 200 min 1.
    - Practicals: 3,722 at 100 min, 97 at 50 min (mostly UHU005P ×42 and UME751P ×24, single-slot in the sheet) and 1 at 200 min (2C21 Wednesday 08:00–11:20 UCS301P, LAB+repeat+LAB).
    - Lectures: 8,119 at 50 min, 1,646 at 100 min (1,512 of them are elective options repeated across two periods).
    - Tutorials: 702 at 50 min, 95 at 100 min. Unknown: 595 at 50 min, 37 at 100 min.
  - Entries no longer include fake "LAB" courses or initials-only "courses" (only 2 odd cells are left: `LAB12`, `LAB2`).
  - Also fixed: `"10:30: AM"` failed to parse, and non-elective cells kept only the first room/faculty.
  - Published as timetable version 37 (498 groups, 15,014 entries); version 1 is kept, unpublished.
  - Grid: one equal-height row per 50 minutes, so a 2-slot block is twice as tall, with the full time range on every card (desktop and mobile).
  - The clash check uses `end_time`, so it now sees the second slot (`tests/test_timetable_clash.py`).
- **B4 Save as PDF**: a button calls `window.print()` (0 new dependencies). Print CSS shows only the group header, a "generated <date>" line and the full week grid (A4 landscape) at any screen width, including mobile.
- **B5 group combobox** (`frontend/src/components/GroupCombobox.jsx`):
  - An ARIA combobox: listbox with `role="group"` per year and section, `aria-activedescendant`, arrow keys, Enter and Escape, `<mark>` highlights, max-height 280px with scrolling, empty, loading and error states, 44px rows.
  - A year filter, pre-selected from the student's batch. `/timetable/groups` takes `year` and returns `sheet_name` (cap 200).
- **C6**: the Campus Info page, its nav and footer links and its CSS are deleted. The Home card is removed, the CTA points to `/map`, `/campus-info` redirects to `/map`, and "Patiala, Punjab, India" is in the footer.
- **C7**: `docker compose -p ucmsfresh down -v` removed 3 containers, 2 named volumes plus 1 anonymous volume, and 1 network, all ucmsfresh. The dev stack's containers and volumes were checked before and after and are intact.
- **E8 names**: letters in any script plus combining marks, space and `. ' ’ -`; at least one letter; 2–70 characters; NFC-normalised; checked in linear time (`unicodedata` on the backend, `\p{L}\p{M}` on the client). Digits (any script), symbols, emoji and tabs are rejected.
- **E9**: client password minimum is 8, with a live "Too short (N more)" hint. **E10**: `autocomplete` is `name` / `email` / `new-password` on sign-up and `username` / `current-password` on login.
- **E11**: the 8 `nameflow.*@thapar.edu` accounts were deleted (ids 2675–2678 and 2872–2875; no references in other tables). `browsertest.student` and `browsertest.faculty` are kept.
- **F13 professor emails vs `firstname.lastname`** (413 professors):
  - 211 match, and 33 have that shape but a different name (`seema@`-style forms, initials, short forms).
  - 117 use other formats, including 3 with student-like formats (`sbawa_phd18`, `parora_phd20`, `rkaur1_phd19`).
  - 17 are non-thapar or malformed, including `vikram.chopra@thapar,edu` (id 215) and `amit.kumar2@ thapar.edu` (id 316). 35 have no email.
  - The rules therefore never assume a professor's email is `firstname.lastname`.
- **F14 sign-up email rules**: `backend/app/core/email_rules.py`, mirrored in `frontend/src/utils/authValidation.js`; see the README.
  - A professor's exact email (case-insensitive) or a `firstname.lastname` address gets the same 400 "Faculty accounts are created by an admin." The response for a real professor email and for an invented one is the same.
  - Look-alikes are rejected: `thapar.edu.evil.com`, `thapar-edu`, `.in`, subdomains, Cyrillic and fullwidth characters, U+017F.
- **F15**: `users.program_code` and `users.admission_year` (migration `a7c2e5d91f30`) are stored at sign-up. `year_of_study` is computed: the academic year starts in July, and the year is capped at the program length. `/profile` shows batch and year, and the year pre-selects the timetable picker.
- **F16**: a new Admin "Users" tab (`GET /admin/users`) shows the email-format flag, the batch, and the professor whose email matches as a suggestion only. Linking always takes the admin's click and a confirm, through the existing `POST /professors/{id}/link-user`. A manual professor search and Unlink are also included.
- **Tests**:
  - Backend: fast suite 241 passed (was 184); slow suite (run once, at the end) 10 passed in 179 s.
  - Frontend: `npm test` 11/11, eslint 0 errors (2 old warnings), build OK.
  - Browser: 57/57 checks at 1280 and 375; screenshots and two sample PDFs are in `docs/screenshots/batch1/`.
  - The browser run created `uiverify_be24@thapar.edu` and removed it afterwards.

### In progress
- Nothing. **E12** (Brave crashes after 3 characters in the name field) was left alone as instructed.

### Decisions to review
1. A lecture followed by faculty initials alone is treated as 2 slots (81 sessions), the same as a practical. Initials under a lecture could also just be the next period's faculty note.
2. The 200-minute UCS301P session (2C21 Wednesday) is joined because the same code repeats. It could be two separate labs.
3. In an elective cell continued by `LAB`, every option runs the full 100 minutes unless it carries `(Upto …)`.
4. "CAPSTONE PROJECT" is labelled "tutorial" because its last letter is T (old behaviour, unchanged).
5. Rejecting a professor's exact email still shows that the address is reserved, even though the message is uniform. Alternative: accept it silently and flag it for the admin.
6. There is no "admin creates faculty account" flow yet, so faculty can only be linked to an account they made with a non-faculty-format address.
7. `PROGRAM_YEARS` only knows `be` = 4 years; other program codes store but show no year.
8. Names allow the curly apostrophe; only U+0020 counts as a space.
9. Save as PDF uses the browser's print dialog (0 dependencies). A one-click PNG would need `html-to-image` (1 dependency).
10. The Home feature grid now has 5 cards (3 + 2 at desktop).

### Open questions
- Should the Brave crash (E12) be investigated now that the other browsers are clean?
- Who creates faculty accounts (see decision 6)?
- Earlier open questions that are now resolved: non-ASCII names (now allowed), the 6–7 character client password gap (fixed), the nameflow test accounts (deleted), Campus Info (deleted).

### Exact next step
Review the decisions above and approve how to commit this batch (suggested split: data overrides, timetable durations + PDF + combobox, auth/email rules + profile + admin users, Campus Info removal). Then E12, then Phase 5 (navbar regroup).

## Session handoff (2026-12-04): "typing a full name on Create Account crashes the browser"

### Done
- **Crash not reproduced.** Typed slowly, pasted, several spaces, 200 chars (field caps at 70), non-ASCII, apostrophe, at 1280 and 375, in: Playwright Chromium (headless and headed on WSLg), Windows Chrome 158.0.8127.89 and Windows Edge 158.0.4370.45 (fresh temp profiles, driven over CDP, with an autofill name profile loaded). No renderer or browser crash, no console/page errors, 0 network requests while typing, about 10 ms CPU per keystroke, flat heap, no work when idle. Firefox is not installed (WSL or Windows), so it was not tested.
- **Ruled out in code**: the name `onChange` is a plain setter; no effect depends on the name; no request per keystroke; validation regexes run only on submit, and the name is capped at 70 chars (worst case about 3 µs); base `.btn` uses `:where` and does not touch auth inputs; session refresh only runs with a token.
- **Fixed: backend regex DoS (real, separate from the crash).** `contains_injection_payload` (e.g. `select\s+.*from`, `<[^>]*>`) is quadratic and ran on `full_name`/`email`/`password` (login: `email`/`password`/`role`) before any length check: about 1 s at 20k chars, about 6 s at 50k. Fix: `max_length` on `UserCreate`/`UserLogin` (`backend/app/schemas/user.py`), and `is_valid_full_name` runs its linear anchored pattern first (`backend/app/core/security.py`).
- **Fixed: apostrophes in names were stored HTML-escaped** ("Sean O'Brien" showed as "Sean O&#x27;Brien" in the navbar). `register` now stores the validated name as typed (`backend/app/routers/auth.py`).
- **Client**: `maxLength={100}` on both email inputs (`frontend/src/pages/Login.jsx`), matching the backend; the submit-time sanitizer is quadratic on long pastes.
- **Tests**: 21 new cases in `backend/tests/test_auth.py` (validator time limit on adversarial strings, 422 for oversized register/login fields within 1 s, name length/characters with round-trip). They fail on the old code (10 fail, 74 s) and pass on the new code. Backend fast suite 184 passed; frontend lint 0 errors (2 old warnings), `npm test` 4/4.
- **Browser check**: register via typed and pasted names at 1280 and 375. Each got 201, a stored token, the app shell replacing the form, no errors and no horizontal overflow.

### Decisions to review
- Over-long auth fields now return 422 (Pydantic message) instead of 400. The UI caps every field, so users never see it.
- Login password cap is 1024, not 128, because `seed_admin` puts no cap on `ADMIN_PASSWORD`.

### Open questions
- Non-ASCII names (e.g. "José") are rejected by both client and server. Keep that rule?
- The client allows 6-7 character passwords, but the backend requires 8, so those fail only after submit.
- Test accounts `nameflow.*@thapar.edu` (8) were created in the dev DB by the browser check.

### Exact next step
Get browser and OS details from the reporter (see the bug report reply) and retest on that setup. Everything here is uncommitted on `simar`.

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
