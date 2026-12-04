# Unified Campus Management System — TIET

A single web platform for Thapar students covering Lost & Found, Professor Cabin Info,
Academic Calendar, Subgroup Schedules, Societies, and Campus Map.

---

## Tech Stack

| Layer    | Technology                                  |
|----------|---------------------------------------------|
| Frontend | React + Vite, Fetch API, plain CSS          |
| Backend  | Python, FastAPI, SQLModel, Alembic, Uvicorn |
| Database | PostgreSQL 16                               |
| Auth     | JWT (Bearer), Passlib, @thapar.edu domain   |
| DevOps   | Docker, Docker Compose                      |
| VCS      | Git + GitHub                                |

---

## Implemented Features

Every page requires sign-in (`@thapar.edu` accounts only). Routes are stable:

| Module | Route | Notes |
|---|---|---|
| Dashboard | `/` | Today card (your saved timetable group, next class, holiday/break notices), upcoming events, active appointments, notifications |
| Timetable | `/schedule/:group` | Parsed from the official Excel workbook (2-slot labs as one block, durations read from the sheet); group search by year and section; Download PNG and Save as PDF; admin uploads and publishes versions |
| Faculty directory | `/faculty` | 413 professors, search/filter, profile pages, cabin links to the campus map, appointment booking |
| Appointments | `/appointments`, `/requests` | Request, confirm/decline, propose new times, auto-confirm (off by default), blackout dates, notifications |
| Societies | `/societies` | 59 societies from the dataset |
| Lost & Found | `/lost-found` | Reports with photo upload (type sniffed from file content, size-capped), Open/Claimed/Resolved status, search and filters, admin moderation |
| Academic Calendar | `/calendar` | Month and upcoming-list views, category filter, `.ics` export, official calendar image |
| Campus Map | `/map` | Searchable buildings, classrooms, labs, hostels and facilities with pins on the campus map image |
| Profile | `/profile` | Your account; students also see batch (e.g. BE 2024) and year of study, derived from the email |
| Admin | `/admin` | CRUD for professors, societies, calendar events and map locations; timetable upload; all appointments; users (email-format flags, link a user to a professor record, create faculty accounts, reset passwords) |

Security: JWT bearer tokens (24 h, refreshed while the app is open, sessions capped
at 7 days), every non-auth route requires a token (enforced by
`tests/test_route_allowlist.py`), admin routes require the `admin` role (enforced by
`tests/test_admin_route_protection.py`), rate limits on sign-in/registration and on
report/booking creation, CORS limited to `CORS_ORIGINS`, and the backend refuses to
start in production with the default `SECRET_KEY`.

Sign-up (`backend/app/core/email_rules.py`, mirrored in `frontend/src/utils/authValidation.js`):
student-format addresses (`name_be23@thapar.edu`) are accepted, and the program and
admission year are stored from them. Faculty-format addresses (`firstname.lastname@thapar.edu`)
and any professor's listed email get "Faculty accounts are created by an admin". Other
`@thapar.edu` addresses are accepted and flagged in the admin user list. Everything else
is rejected. **Email ownership is not verified**: anyone can register an unused address
they do not own. This stays true until Google sign-in (or another verified sign-in) is added.

Faculty accounts are created by an admin (Admin → Users, or a professor's page). The admin
never picks a password: the server returns a single-use set-password link (`/set-password#…`,
valid 72 hours, stored only as a SHA-256 hash) that the admin copies once and sends. The same
link is used for admin-triggered password resets. Account actions are recorded in `account_events`.

---

## Production Deployment Preparation

This repository includes configuration for Vercel (frontend), Render
(FastAPI), Neon (PostgreSQL), and private Supabase Storage (images via its S3 API).
Verify the live service settings and complete the deployment checks below before
treating the rollout as finished. Render Free suspends idle
services, can take about a minute to wake, and uses ephemeral local storage. It is
intended for testing and hobby use; it does not provide high availability or guaranteed
uptime.

### Deployment sequence

1. Create a Neon PostgreSQL database and use its pooled connection URL as `DATABASE_URL`.
   Preserve URL-encoded credentials. Alembic handles encoded percent signs.
2. In Supabase Storage, create a **private** bucket and enable its S3 protocol in
   Storage settings. Generate server-side S3 credentials and copy the endpoint and
   actual project region shown on the S3 configuration page. The endpoint should be
   `https://<project-ref>.storage.supabase.co/storage/v1/s3`. Set
   `IMAGE_STORAGE_BACKEND=s3`, `S3_ENDPOINT_URL`, `S3_REGION`, `S3_BUCKET`,
   `S3_ACCESS_KEY_ID`, and `S3_SECRET_ACCESS_KEY` on Render. The backend signs requests
   with Signature Version 4 and path-style addressing. FastAPI proxies images, so no
   public bucket access, browser credentials, bucket CORS, or public image domain is
   required. The bucket remains private, but `/uploads/<filename>` remains publicly readable
   to preserve the Lost & Found image workflow; do not upload sensitive images. Supabase
   S3 keys are server-side credentials with broad storage access: keep them only in
   Render's environment and never expose them to the frontend.
3. Configure Render with root directory `backend`, Python 3 runtime, build command
   `pip install -r requirements.txt`, start command
   `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, and health path `/health`. The
   `.python-version` file pins the runtime to Python 3.12. Set `ENVIRONMENT=production`,
   `SECRET_KEY` (random, 32+ characters), `DATABASE_URL` (Neon pooled PostgreSQL URL),
   `CORS_ORIGINS=https://<vercel-domain>`, `ALLOW_SELF_REGISTRATION=false`,
   `ACCESS_TOKEN_EXPIRE_MINUTES=1440`, `IMAGE_STORAGE_BACKEND=s3`, `S3_ENDPOINT_URL`,
   `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and
   `MAX_UPLOAD_SIZE_MB=5`. `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_NAME` are only
   needed for the one-off trusted admin seed command.
4. Before exposing the API, run `alembic upgrade head` from `backend` on your own machine
   against Neon's **direct (non-pooled)** URL (see "Migrations" below). Review migrations and
   back up data first. Production startup never creates or alters the schema; Alembic is the
   authority. Render Free has no shell or pre-deploy command.
5. Provision the first admin from the same trusted environment by setting `ADMIN_EMAIL`,
   `ADMIN_PASSWORD`, and `ADMIN_NAME`, then running `python -m seed.seed_admin`. This is
   create-only: existing account data and password hashes are not overwritten. Remove
   the one-off password value afterward.
6. Import branch `dev` into Vercel with root directory `frontend`, framework preset
   Vite, build command `npm run build`, and output directory `dist`. Select Node.js
   22.x in the Vercel project settings and set `VITE_API_URL` to
   `https://unified-campus-tiet-api.onrender.com`. `frontend/vercel.json` rewrites app routes to
   `index.html` and applies the security headers/CSP. Its CSP allows the configured
   Render API origin for API requests and proxied images; if your Render service uses
   a different hostname, update that origin in `frontend/vercel.json` and set the same
   value for `VITE_API_URL`.
7. Set Render `CORS_ORIGINS` to the exact production Vercel origin (including any
   custom domain). Credentialed CORS is disabled;
   the API uses bearer tokens.

### Render free tier realities

- A free service sleeps after about 15 minutes idle; the next request cold-starts for roughly a
  minute. Open `/health` before a demo to wake it. The frontend shows errors until it is up.
- There is no Shell and no pre-deploy command, so migrations and seeding run from your machine.
- The 5-minute booking-expiry sweep (`_booking_sweep_loop`) only runs while the service is awake.
  Expiry also happens lazily whenever a booking is read, so a sleeping service never shows stale
  state; the sweep only tidies threads nobody has opened.
- The filesystem is ephemeral: images must live in Supabase (`IMAGE_STORAGE_BACKEND=s3`).
- Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`; health check path: `/health`
  (returns 503 when the database is unreachable).

### Migrations: run from your machine, not in the start command

Do not put `alembic upgrade head` in the start command. It would run on every cold start
(slower wake-ups), could run twice on a restart, and needs Neon's direct URL, while the app should
use the pooled one. Run it once per release from `backend`, with Neon's **direct** URL:

```bash
DATABASE_URL="$NEON_DIRECT_URL" alembic upgrade head && DATABASE_URL="$NEON_DIRECT_URL" alembic current
```

The full step-by-step order is in `docs/DEPLOY_RUNBOOK.md`.

### Content Security Policy (`frontend/vercel.json`)

Verified against the production build with these headers applied: every route and action produced
zero CSP violations in the browser console.

| Directive | Value | Why |
|---|---|---|
| `default-src` | `'self'` | Everything not listed below is same-origin only. |
| `script-src` | `'self'` | Vite emits only external module scripts; no inline scripts, no `eval`, no wildcard. |
| `style-src` | `'self' 'unsafe-inline'` | Radix positions popovers and menus with inline `style` attributes, and the toast library (sonner) injects a `<style>` element at runtime. |
| `font-src` | `'self'` | Fraunces and DM Sans are self-hosted (`@fontsource-variable`). |
| `img-src` | `'self' data: blob: <API origin>` | `data:` for inline SVG and the PNG timetable export, `blob:` for photo previews, the API origin for `/uploads/` images. |
| `connect-src` | `'self' <API origin>` | `fetch` calls to the Render API; the PNG export reads same-origin font files. |
| `object-src` | `'none'` | No plugins. |
| `base-uri` | `'self'` | Stops injected `<base>` tags from redirecting relative URLs. |
| `frame-ancestors` | `'none'` | The app cannot be framed (clickjacking). |
| `form-action` | `'self'` | Forms can only post to the app itself. |

The API origin is `https://unified-campus-tiet-api.onrender.com`; change it in `vercel.json` and
`VITE_API_URL` together if the Render hostname changes. The same file keeps the SPA rewrite
(`/(.*)` to `/`).

### Existing image migration and verification

Rows retain `/uploads/<filename>`. The API checks Supabase Storage first and falls back to same-named
local files during migration. Export the Docker upload volume to a trusted workstation,
configure the full production environment and local `UPLOAD_DIR`, then run
`python -m seed.migrate_uploads_to_s3` from `backend` for a dry run and
`python -m seed.migrate_uploads_to_s3 --apply` to upload. Existing objects are skipped
and database rows are unchanged. Keep the export until you verify uploads, image reads,
and deletion. Do not rely on Render's ephemeral filesystem.

Before calling deployment complete, verify `/health`, migrations, admin login and role
permissions, registration policy, cross-domain API requests, Vercel refresh/deep links,
and upload/retrieve/delete against Supabase Storage. Email ownership is not verified; see the security
notes above. No external service configuration is implied by this documentation.

---

## Prerequisites

Install these before anything else:

- [Git](https://git-scm.com/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

That's it. Docker handles Python, Node, and PostgreSQL — you don't need to install them separately.

---

## Getting Started

### 1. Clone the repo

```bash
git clone https://github.com/Simarbir2112006/unified-campus-tiet.git
cd unified-campus-tiet
```

### 2. Create your environment files

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

`.env.example` ships with empty values, so fill in the local development values
below (these are plain Docker Compose defaults, not secrets):

**backend/.env**
```
ENVIRONMENT=development
DATABASE_URL=postgresql://postgres:postgres@db:5432/campus_db
CORS_ORIGINS=http://localhost:5173
UPLOAD_DIR=/data/uploads
MAX_UPLOAD_SIZE_MB=5
ADMIN_EMAIL=admin@thapar.edu
ADMIN_PASSWORD=Admin@123
```

**frontend/.env**
```
VITE_API_URL=http://localhost:8000
```

### 3. Start everything

```bash
docker compose up --build
```

First time will take a few minutes as Docker pulls images and installs dependencies.
After that it will be much faster.

### 4. Run database migrations

```bash
docker compose exec backend alembic upgrade head
```

This creates every table. Run it once after the containers are up, and again any
time new migrations are added (for example after pulling).

### 5. Seed the data

Run these in order (all idempotent — safe to re-run any time):

```bash
docker compose exec backend python -m seed.seed_admin          # real admin account from ADMIN_EMAIL/ADMIN_PASSWORD
docker compose exec backend python -m seed.seed_professors      # 20 hand-curated professor records
docker compose exec backend python -m seed.import_profs         # bulk-imports the full data/profs/ dataset (413 records)
docker compose exec backend python -m seed.import_societies     # imports data/society/ dataset (59 records)
docker compose exec backend python -m seed.seed_lost_found       # 10 fictional Lost & Found demo reports (see note)
docker compose exec backend python -m seed.seed_campus          # academic calendar events + campus map locations
```

Note: `seed_lost_found` needs the placeholder images in `backend/seed/demo_photos/`,
which are gitignored on purpose, so on a fresh clone it stops with "Demo photo not
found". Get the folder from a teammate, or skip this step (Lost & Found works without
demo data).

The timetable is loaded through the app, not a seed script: sign in as the admin,
open **Admin → Timetable**, upload `data/timetable/TIME TABLE JULYTODEC2026.xlsx`
and press **Publish**.

See `backend/seed/README.md` for what each script does. The admin account is
separate from the built-in developer test account below.

### 6. Run the tests

```bash
docker compose exec backend pytest -m "not slow"   # fast suite (seconds)
docker compose exec backend pytest -m slow         # parses the real timetable workbook (slower)
docker compose exec frontend npm run lint
docker compose exec frontend npm test
```

All tests should pass. The backend tests use the development database and clean up
the rows they create. CI (`.github/workflows/ci.yml`) runs the same commands on
every push, with the slow tests in their own job.

Steps 1-6 were last verified on 2026-12-03 from a clean copy of the repository (no
`.env`, no `node_modules`, fresh database volume): migrations, every seed script
except `seed_lost_found` (it needs the gitignored demo photos, see the note in step 5),
the fast backend tests, and frontend lint, test and build. The slow timetable tests
were run on the regular development stack instead.

### 7. Verify it is working

| Service     | URL                        |
|-------------|----------------------------|
| Frontend    | http://localhost:5173       |
| Backend API | http://localhost:8000       |
| API Docs    | http://localhost:8000/docs  |

### 8. Stopping

```bash
docker compose down      # stops containers, keeps database data
docker compose down -v   # stops containers and wipes database (fresh start)
```

---

## Branch Structure

```
teammate-1 ──┐
teammate-2 ──┤──→  dev  ──→  main
teammate-3 ──┘
```

| Branch       | Purpose                                               |
|--------------|-------------------------------------------------------|
| `main`       | Stable version only. Updated before demos/submissions |
| `dev`        | Active development. All PRs merge here                |
| `teammate-1` | Personal working branch for teammate 1                |
| `teammate-2` | Personal working branch for teammate 2                |
| `teammate-3` | Personal working branch for teammate 3                |

**Rules:**
- Never push directly to `dev` or `main`
- Always work on your personal branch
- Open a PR into `dev` when your work is ready
- Only the project admin reviews and merges PRs

---

## Setting Up Your Branch (Do This Once After Cloning)

```bash
git checkout dev                # switch to dev first
git pull origin dev             # make sure you have the latest
git checkout -b teammate-x      # replace x with your number e.g. teammate-1
git push origin teammate-x      # push it to GitHub
```

---

## Day to Day Workflow

### 1. Before starting work, sync with dev

```bash
git checkout dev
git pull origin dev
git checkout teammate-x
git merge dev
```

Do this every time before you start working so you have your teammates latest merged work.

### 2. Do your work, then commit

```bash
git add .
git commit -m "feat(lost-and-found): add post creation endpoint"
git push origin teammate-x
```

### 3. Open a Pull Request

1. Go to https://github.com/Simarbir2112006/unified-campus-tiet
2. You will see a banner — **"teammate-x had recent pushes"** → click **Compare & pull request**
3. Make sure it says `base: dev` ← `compare: teammate-x` (double check this every time)
4. Add a clear title and a short description of what you did
5. Click **Create pull request**
6. The project admin will review and merge it into `dev`

---

## Commit Message Format

We follow the Conventional Commits standard.

```
type(scope): short description
```

| Type       | When to use                            |
|------------|----------------------------------------|
| `feat`     | Adding something new                   |
| `fix`      | Fixing a bug                           |
| `chore`    | Setup, config, dependencies            |
| `docs`     | README or comments only                |
| `refactor` | Restructuring code, no behavior change |
| `style`    | Formatting only, no logic change       |

**Examples:**
```
chore: add docker compose config
feat(auth): add JWT login endpoint
fix(schedules): correct subgroup filter query
docs: update README with branch setup steps
refactor(professors): move search logic to service layer
```

**Rules:**
- Always lowercase
- No period at the end
- Keep it under 72 characters
- Be specific — `fix: bug` is bad, `fix(auth): token not expiring correctly` is good

---

## External Contributors

If you are not part of the core team but want to contribute:

1. **Fork** the repo on GitHub using the Fork button on the top right
2. Clone your fork locally

```bash
git clone https://github.com/your-username/unified-campus-tiet.git
cd unified-campus-tiet
```

3. Create a branch for your work

```bash
git checkout -b feature/what-you-are-adding
```

4. Make your changes, commit using the commit format above, and push to your fork
5. Open a Pull Request from your fork into the `dev` branch of the original repo
6. The project admin will review it

---

## Project Structure

```
unified-campus-tiet/
├── backend/
│   ├── app/
│   │   ├── core/        # config, file upload handling
│   │   ├── models/      # database models
│   │   ├── schemas/     # request and response schemas
│   │   ├── routers/     # API route handlers
│   │   ├── services/    # booking rules, timetable parser/import
│   │   └── db/          # database engine and session
│   ├── migrations/      # Alembic migrations
│   ├── seed/            # idempotent seed/import scripts
│   ├── tests/           # pytest test suite
│   ├── alembic.ini
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/  # reusable UI components
│   │   ├── pages/       # one folder per feature
│   │   ├── api/         # fetch calls to backend
│   │   └── utils/       # pure helpers (+ node --test checks)
│   └── .env.example
├── docker-compose.yml
├── .gitignore
└── README.md
```

---

## Common Issues

**Docker port already in use**

```bash
# Mac/Linux
lsof -i :8000

# Windows
netstat -ano | findstr :8000
```

Kill the process using that port or change the port number in `docker-compose.yml`.

**Backend cannot connect to database**

```bash
docker compose up db
# wait for it to be ready, then in a new terminal
docker compose up backend
```

**Changes not reflecting**

The backend has hot reload and the frontend Vite dev server auto refreshes.
If something seems stuck run:

```bash
docker compose down
docker compose up --build
```
