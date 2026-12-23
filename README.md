# Unified Campus Management System (UCMS)

One web app for Thapar Institute (TIET) students, faculty and admins: timetables, the faculty
directory and appointment booking, the academic calendar, the campus map, societies and Lost & Found.

UCMS is a student project. It is not an official Thapar Institute product and is not endorsed by the
institute.

## Live demo

| | URL |
|---|---|
| Frontend | https://ucms-tiet.vercel.app |
| API | https://unified-campus-tiet-api.onrender.com (health check: `/health`) |

The API runs on Render's free tier, which sleeps after about 15 minutes without traffic. The first
request after that can take 30 to 60 seconds while the service wakes up; the app shows errors until
it answers. Opening `/health` first wakes it.

Every page needs a signed-in `@thapar.edu` account. Whether students can create their own account
depends on the `ALLOW_SELF_REGISTRATION` environment variable on the API, so sign-up may be closed.
Faculty accounts are always created by an admin.

## Features

**Find a professor**
- Directory of 413 professors with search and filters, a profile page per professor, and cabin
  locations linked to the campus map.

**Book an appointment**
- Students pick a slot from the professor's availability (weekly windows and blackout dates, read in
  India time) and send a request.
- The request moves through a negotiation flow: pending, confirmed, declined, reschedule proposed
  (the professor offers up to 3 other times), cancelled, expired and completed. Faculty can also mark
  a completed appointment as a no-show within 48 hours.
- Professors can turn on auto-confirm (off by default).
- In-app notifications for every change, with mark-as-read and mark-all-read.

**Check the timetable**
- Weekly timetable for every group, parsed from the official Excel workbook. Only the published
  version is shown; an admin uploads a new workbook, reviews the diff and publishes it.
- Group search and deep links such as `/schedule/3X14`.
- Export as a PNG image, a calendar file (`.ics`) or the browser's print-to-PDF.

**Know what is happening on campus**
- Academic calendar with month and list views, category filters and `.ics` export.
- Campus map with searchable buildings, classrooms, labs, hostels and facilities, pinned on a map
  image.
- 59 student societies with a page each.

**Lost & Found**
- Report lost or found items with a photo. The file type is checked from its content and the size
  is capped. Reports can be Open, Claimed or Resolved, and can be searched and filtered.

**Administer**
- Create, edit and delete professors, societies, calendar events and map locations.
- Upload and publish timetables, and view all appointments.
- Manage users: email-format flags, link a user to a professor record, and create faculty accounts.
  The admin never sets a password. The server returns a single-use set-password link (valid 72 hours,
  stored only as a SHA-256 hash) that the admin sends to the professor. The same kind of link is used
  for password resets, and account actions are recorded in an audit table.

## Tech stack

Versions are the pinned or locked versions in `frontend/package-lock.json` and
`backend/requirements.txt`.

| Layer | Technology |
|---|---|
| Frontend | React 19.2.8, Vite 8.2.2, React Router 7.18.7 |
| UI | Tailwind CSS 4.3.5, shadcn/ui components on Radix (`radix-ui` 1.8.1), lucide-react 1.87.0, sonner 2.0.8 (toasts), html-to-image 1.11.13 (PNG export) |
| Backend | Python 3.12, FastAPI 0.111.0, Uvicorn 0.29.0, SQLModel 0.0.18, SQLAlchemy 2.0.30, Pydantic 2.7.1 |
| Database | PostgreSQL 16, Alembic 1.13.1, psycopg2-binary 2.9.9 |
| Auth | JWT (python-jose 3.3.0, HS256), passlib 1.7.4 with bcrypt pinned to 4.0.1 |
| Uploads | boto3 1.44.18 (S3 API) |
| Tests | pytest 8.2.0, Node's built-in test runner, ESLint 10 |
| Local development | Docker Compose |
| Production | Vercel (frontend), Render (API), Neon (PostgreSQL), Supabase Storage through its S3 API |

## Architecture

```mermaid
flowchart LR
    B[Browser] -->|static app| V[Vercel<br/>React build]
    B -->|HTTPS + bearer token| R[Render<br/>FastAPI]
    R -->|SQL| N[(Neon<br/>PostgreSQL)]
    R -->|S3 API, private bucket| S[(Supabase Storage)]
```

The browser loads the static app from Vercel, then calls the API on Render directly. Only the API
talks to the database and to storage.

**Authentication.** Sign-in (`POST /auth/login`) returns a JWT that the frontend sends as a bearer
header; no cookies are used, so CORS runs without credentials. Tokens last 24 hours. The frontend
refreshes them through `POST /auth/refresh` while the app is open; the refresh re-reads the user's
role from the database and stops working 7 days after the original sign-in. Every route except the
auth endpoints, `/health` and `/uploads/` needs a token, and admin routes need the `admin` role. Tests
enforce both (`test_route_allowlist.py`, `test_admin_route_protection.py`).

**Booking state machine** (`backend/app/services/booking.py`).

```
request ──> pending ──confirm──> confirmed ──(end time passes)──> completed ──> no_show
  │           │  └──decline──> declined          └──cancel──> cancelled
  │           ├──propose 1-3 times──> reschedule_proposed ──accept──> confirmed
  │           │                         └──ask for another day──> pending (max 3 rounds)
  │           └──withdraw──> cancelled   (reschedule_proposed can also be withdrawn)
  └──(professor has auto-confirm on)──> confirmed
pending and reschedule_proposed ──(no answer in time)──> expired
```

A pending request expires after 72 hours. A proposal expires after 48 hours or at the earliest
proposed time, whichever comes first. Confirming a slot declines other pending requests for the same
professor and time. A student can have at most 3 active requests.

**Expiry.** Expiry is applied lazily: whenever an appointment is read or acted on, it is expired
first if it is overdue, so users never see a stale state. A background task also sweeps every 5
minutes to expire overdue requests and mark past confirmed appointments as completed. On Render's
free tier that sweep only runs while the service is awake; the lazy check covers the rest.

**Uploads.** Photos go to a private Supabase Storage bucket through its S3 API. The bucket is never
exposed. The browser loads images from the API's `/uploads/<filename>` route, which reads the object
from storage and returns it. In local development (`IMAGE_STORAGE_BACKEND=local`) files are stored on
disk under `UPLOAD_DIR` instead.

## Quick start (local)

You need Git and Docker with Docker Compose. Docker supplies Python, Node and PostgreSQL.

```bash
git clone https://github.com/Simarbir2112006/unified-campus-tiet.git
cd unified-campus-tiet
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Fill in `backend/.env` for local development: `ENVIRONMENT=development`, `DATABASE_URL` pointing at
the Compose database (host `db`, database `campus_db`, user and password as set in
`docker-compose.yml`), `CORS_ORIGINS=http://localhost:5173`, `UPLOAD_DIR=/data/uploads`, and
`ADMIN_EMAIL` and `ADMIN_PASSWORD` for the first admin account. `frontend/.env` already points at
`http://localhost:8000`.

```bash
docker compose up --build                              # first start installs dependencies
docker compose exec backend alembic upgrade head       # creates every table
```

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| API | http://localhost:8000 |
| API docs (development only) | http://localhost:8000/docs |

**Seed a clean development database** (each script is safe to run again):

```bash
docker compose exec backend python -m seed.seed_admin         # admin from ADMIN_EMAIL / ADMIN_PASSWORD
docker compose exec backend python -m seed.import_profs       # 413 professors
docker compose exec backend python -m seed.import_societies   # 59 societies
docker compose exec backend python -m seed.seed_timetable     # imports and publishes the timetable workbook
docker compose exec backend python -m seed.seed_campus        # 21 calendar events, 49 map locations
```

Optional demo data: `seed.seed_booking_demo` (demo accounts and bookings) and `seed.seed_lost_found`
(demo reports; it needs photos in `backend/seed/demo_photos/`, which are not in the repository). See
`backend/seed/README.md`.

To stop the stack and keep everything, run `docker compose stop`. `docker compose down -v` also
deletes the database volume and all uploaded files.

**Without Docker.** You need Python 3.12 (pinned in `backend/.python-version`), Node 20.19+ or 22.12+ (Vite 8) and
a PostgreSQL 16 server. Do not use Python 3.13: psycopg2-binary 2.9.9 has no 3.13 wheel, so the
install falls back to building from source and fails without PostgreSQL build tools.

```bash
cd backend
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
export DATABASE_URL=...            # your local PostgreSQL URL
export UPLOAD_DIR=./uploads        # the default, /data/uploads, is the Docker path
alembic upgrade head
uvicorn app.main:app --reload      # http://localhost:8000

cd ../frontend
npm ci
npm run dev                        # http://localhost:5173
```

The seed scripts need the `data` symlink described in [Database and seeding](#database-and-seeding).

The Compose backend container currently uses the `python:3.11-slim` image; CI and Render use 3.12
from `backend/.python-version`.

## Environment variables

Names only. Never commit values; `.env` files are gitignored.

### Backend (`backend/.env` locally, Render in production)

| Name | Purpose | Required | Production rule |
|---|---|---|---|
| `ENVIRONMENT` | `development` or `production` | Yes in production | `production` turns on the checks below and hides `/docs` |
| `DATABASE_URL` | PostgreSQL connection URL | Yes in production | PostgreSQL URL with host, user, password and database; not `localhost`, `db` or a loopback address. Use Neon's pooled URL |
| `SECRET_KEY` | Signs JWTs | Yes in production | Random, at least 32 characters, not the development default |
| `CORS_ORIGINS` | Comma-separated frontend origins | Yes in production | Each one `https://`, a bare origin with no path, so no trailing slash; no `localhost`, no wildcard |
| `ALLOW_SELF_REGISTRATION` | Lets students create accounts | No | Defaults to `true` in development and `false` in production when unset |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Token lifetime | No | Default `1440` (24 hours) |
| `MAX_SESSION_DAYS` | Longest a session can be refreshed | No | Default `7` |
| `ALLOW_GUEST_LOGIN` | Shows "Continue as guest" and enables `POST /auth/guest` | No | Default `false`; see [Guest access](#guest-access) |
| `GUEST_SESSION_MINUTES` | Guest session length | No | Default `60`; must be above 0. Guest sessions are never refreshed |
| `IMAGE_STORAGE_BACKEND` | `local` or `s3` | Yes in production | Must be `s3` |
| `UPLOAD_DIR` | Folder for local uploads | Local only | Not used with `s3` (except as a fallback while migrating old files) |
| `MAX_UPLOAD_SIZE_MB` | Photo size limit | No | Default `5` |
| `S3_ENDPOINT_URL` | Storage endpoint | Yes in production | `https://`, no credentials or query, path empty, `/` or `/storage/v1/s3` (Supabase: `https://<project-ref>.storage.supabase.co/storage/v1/s3`) |
| `S3_REGION` | Storage region | Yes in production | The region shown in Supabase Storage settings |
| `S3_BUCKET` | Bucket name | Yes in production | A private bucket |
| `S3_ACCESS_KEY_ID` | Storage key ID | Yes in production | Server-side only |
| `S3_SECRET_ACCESS_KEY` | Storage secret | Yes in production | Server-side only |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Used only by `seed.seed_admin` | Seed only | Set in your terminal for the one-off command, then unset; not needed on Render |

The backend refuses to start in production if any of these checks fail
(`backend/app/core/config.py`, tested in `test_production_readiness.py`).

### Frontend (`frontend/.env` locally, Vercel in production)

| Name | Purpose | Required | Production rule |
|---|---|---|---|
| `VITE_API_URL` | API origin the app calls | Yes for production builds | An `https://` origin with no path, query or fragment, otherwise `npm run build` fails. Vite copies it into the public JavaScript at build time, so it is not secret: add it on Vercel as a plain (not sensitive) variable, set before the build. In development it falls back to `http://localhost:8000` |

## Database and seeding

Alembic owns the schema; the app never creates tables at startup. The current head is
`b4e1d7a2c9f0` (`backend/migrations/versions/`).

Production seed order, run once against an empty, migrated database:

1. `python -m seed.seed_admin` creates the first admin (create-only; it never overwrites an existing account).
2. `python -m seed.import_profs` imports 413 professors and applies `data/overrides/professors.json`.
3. `python -m seed.import_societies` imports 59 societies.
4. `python -m seed.seed_timetable` imports the timetable workbook and publishes it.
5. `python -m seed.seed_campus` adds 21 calendar events and 49 campus map locations. The migrations
   do not create these rows.

Expected counts afterwards (`professor | society | calendar_events | campus_locations | published
timetable | users`): **413 | 59 | 21 | 49 | 1 | 1**.

**The data path.** The seed scripts run from `backend/` and read `backend/data/`, but the dataset
lives in `data/` at the repository root. Docker Compose mounts it at `/app/data`, so nothing is needed
there. Outside Docker, link it for the run and remove the link afterwards:

```bash
cd backend
ln -s ../data data      # the link only; never commit it
python -m seed.import_profs   # and the other seeds
rm data                 # removes the link, not the dataset
```

If an empty `backend/data` folder already exists (Docker creates one as a mount point), remove that
empty folder first, or the link is created inside it. CI makes the same link.

The full production procedure, including migrations against Neon's direct URL and the count check, is
in [docs/DEPLOY_RUNBOOK.md](docs/DEPLOY_RUNBOOK.md).

## Testing and CI

```bash
docker compose exec backend pytest -m "not slow"   # fast suite
docker compose exec backend pytest -m slow         # parses the real timetable workbook (a few minutes)
docker compose exec frontend npm run lint
docker compose exec frontend npm test
docker compose exec -e VITE_API_URL=https://example.com frontend npm run build
```

Last run (2026-12-04): backend 292 fast and 10 slow tests passed; frontend 36 tests passed; lint
reported 0 errors and 2 warnings; the production build passed. The backend tests use the database
in `DATABASE_URL` and clean up the rows they create.

`.github/workflows/ci.yml` runs on every push and pull request, in three jobs:

- **Backend tests:** PostgreSQL 16 service, Python from `backend/.python-version`,
  `pip install -r requirements.txt`, `ln -s ../data data`, `alembic upgrade head`, `pytest -q -m "not slow"`.
- **Backend tests (slow):** the same setup, then `pytest -q -m slow`.
- **Frontend:** Node 20, `npm ci`, `npm run lint`, `npm test`, and `npm run build` with
  `VITE_API_URL=https://ci.example.com`.

## Deployment

| Branch | Role |
|---|---|
| `simar` | Development |
| `dev` | Deployment branch: Render and Vercel build from it |
| `main` | Older snapshot; not used for deployment |

Render and Vercel redeploy when `dev` changes. Release by fast-forwarding `dev` to `simar`:

```bash
git push origin simar:dev     # fast-forward only; never force-push dev
```

If the push is rejected as non-fast-forward, `dev` has commits that `simar` does not: merge them into
`simar` first. Migrations run from your own machine against Neon's direct URL before the new code
needs them, not in the Render start command. Step-by-step commands: [docs/DEPLOY_RUNBOOK.md](docs/DEPLOY_RUNBOOK.md).

Render settings: root `backend`, build `pip install -r requirements.txt`, start
`uvicorn app.main:app --host 0.0.0.0 --port $PORT`, health check `/health` (returns 503 when the
database is unreachable). Vercel settings: root `frontend`, framework Vite, build `npm run build`,
output `dist`.

## Repository layout

```
.github/     CI workflow (ci.yml)
backend/     FastAPI app (app/), Alembic migrations, seed scripts, pytest suite
data/        Source datasets: professors, societies, timetable workbook, overrides
docs/        Status, roadmap, deploy runbook, design notes; index in docs/README.md
frontend/    React app (src/), Vercel config (vercel.json), Vite and ESLint config
```

`DESIGN.md` at the root holds the UI design rules.

## Guest access

Visitors can browse the live site read-only without an account. It is off by default.

- **Enable it:** set `ALLOW_GUEST_LOGIN=true` on the API (on Render: the service's Environment
  tab, then let it redeploy). `GUEST_SESSION_MINUTES` sets the session length (default 60).
  The frontend asks `GET /auth/guest-status` and shows "Continue as guest" on the sign-in and
  create-account page only when it is on. No frontend variable is needed.
- **Guests can** view everything a student can: the faculty directory and profiles, open
  booking slots, the timetable, the academic calendar, the campus map, societies, and the
  Lost & Found list and photos. The API leaves out a reporter's name and phone number for guests.
- **Guests cannot** change anything. Booking, Lost & Found reports and uploads, elective
  choices, notifications, profile and password changes are disabled with a sign-in prompt,
  and admin, faculty and personal pages send guests home.
- **How it is enforced:** the API refuses every request from a guest token that is not
  `GET`, `HEAD` or `OPTIONS` with 403 ("Guests have read-only access. Sign in to do this."),
  in one middleware in `app/main.py` that covers future routes too. Admin and faculty
  endpoints refuse guests through their existing role checks, and personal endpoints return
  empty lists for the shared guest account.
- **The guest account** is one shared row (`guest@ucms.invalid`, role `guest`), created on the
  first guest sign-in. It has no usable password; sign-in, registration and admin password
  resets cannot reach it. Guest sign-ins are rate-limited per client IP like normal sign-in
  and are counted in the API log, not in the database.
- When the guest session ends (expiry or a 401), the app returns to sign-in and says so.

## Security notes

- **Tokens:** HS256 JWTs signed with `SECRET_KEY`, sent as bearer headers. Lifetime 24 hours,
  sessions capped at 7 days, and role changes take effect at the next refresh.
- **Passwords:** hashed with passlib, using PBKDF2-SHA256 for new hashes. bcrypt (pinned to 4.0.1 for
  passlib compatibility) is kept only to verify older hashes. Over-long passwords are rejected.
- **Production config:** the backend will not start with a default secret, a local database, non-HTTPS
  or localhost CORS origins, or local image storage (see the variable table above). API docs are off
  in production.
- **Headers:** `frontend/vercel.json` sets a Content Security Policy (scripts from the app's own origin
  only, API calls and images only from the app and the Render API, no framing, no plugins),
  `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, a strict referrer policy and a
  permissions policy that blocks geolocation, camera and microphone. The API sends the same non-CSP
  headers. `style-src` allows inline styles because Radix positions popovers with inline styles and
  sonner injects a style element.
- **Storage:** the bucket is private and storage keys stay on the server. Images are served through
  `/uploads/<filename>`, which needs no sign-in, so anyone with an image's link can load it.
- **Rate limits:** on sign-in, registration, set-password, and creating bookings and Lost & Found reports.
- **Accounts:** professors cannot sign up themselves. Faculty-format addresses and any address listed
  for a professor are refused at registration; faculty accounts are created by an admin.
- **Email ownership is not verified.** Anyone can register an unused `@thapar.edu` address they do not
  own. Google sign-in is planned to close this.

## Known limitations and roadmap

- Render's free tier sleeps when idle, so the first request can take 30 to 60 seconds.
- No Google sign-in yet, so email ownership is not checked (planned).
- The faculty directory has no "Bookable online" badge; the list API does not say which professors
  have availability set.
- The campus map uses a placeholder image.
- Sign-up accepts student addresses in the form initial plus last name, `_be` and a two-digit year
  (for example `rkumar_be24@thapar.edu`). Professors use `firstname.lastname@thapar.edu` and get their
  accounts from an admin. Other `@thapar.edu` addresses are accepted and flagged for the admin.
- A crash during sign-up in the Brave browser has been reported and is under investigation.
- Lost & Found reports have no owner, so only admins can change or delete them.

## Team and license

Contributors, from the git history: Simarbir Singh Sandhu, Gurkirat Singh Dhaliwal and Aman Sharma.

The repository has no license file yet, so no license is granted.
