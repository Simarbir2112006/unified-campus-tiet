# Deploy runbook (commands for you to run, in order)

Nothing here has been run against Neon, Render, Vercel or Supabase. Put every secret in an
environment variable in your own terminal; never paste values into files or chat.

## 0. Terminal variables (names only)

```bash
export NEON_DIRECT_URL=...      # Neon "direct" (non-pooled) URL, for migrations, seeding, restore
export ENVIRONMENT=production
export SECRET_KEY=...           # any 32+ character random string (only validated here)
export CORS_ORIGINS=https://ucms-tiet.vercel.app
export IMAGE_STORAGE_BACKEND=s3
export S3_ENDPOINT_URL=...  S3_REGION=...  S3_BUCKET=...  S3_ACCESS_KEY_ID=...  S3_SECRET_ACCESS_KEY=...
export ADMIN_EMAIL=...  ADMIN_PASSWORD=...  ADMIN_NAME=...   # only for step b-A
```

Setup once (the scripts read `backend/data`, which Docker normally mounts):

```bash
cd ~/ucms-deploy/backend
python3.12 -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt
ln -sfn ../data data
```

## a. Apply migrations to Neon

```bash
cd ~/ucms-deploy/backend && source .venv/bin/activate
export DATABASE_URL="$NEON_DIRECT_URL"
alembic upgrade head
alembic current        # expect: b4e1d7a2c9f0 (head)
```

The migrations also create the 21 calendar events and 49 map locations.

## b. Data: pick ONE option

### Option A: fresh, clean data (recommended for a student demo)

```bash
python -m seed.seed_admin                          # create-only; uses ADMIN_EMAIL / ADMIN_PASSWORD
python -m seed.import_profs --dry-run              # expect 413 rows, 0 rejected
python -m seed.import_profs                        # 413 professors; data/overrides/professors.json is applied automatically
python -m seed.import_societies                    # 59 societies
python -m seed.seed_timetable                      # imports and publishes the workbook once
unset ADMIN_PASSWORD
# Check counts (psql runs inside the local db container, so no client install; the URL is passed through, not printed):
docker exec -e NEON_DIRECT_URL campus_db sh -c 'psql "$NEON_DIRECT_URL" -Atc "select (select count(*) from professor), (select count(*) from society), (select count(*) from calendar_events), (select count(*) from campus_locations), (select count(*) from timetable_versions where is_published), (select count(*) from users)"'
# expect: 413 | 59 | 21 | 49 | 1 | 1
```

Left out on purpose: demo accounts (`seed_booking_demo`), demo Lost & Found reports and photos
(`seed_lost_found`), and every booking. Do not run those two scripts.

### Option B: copy your local database to Neon

Local DB from `docker-compose.yml`: user `postgres`, database `campus_db`, container `campus_db`.
This only reads from the local DB. Use an empty Neon database (skip step a; the dump carries the schema and `alembic_version`).

```bash
docker exec campus_db pg_dump -U postgres -d campus_db -Fc --no-owner --no-acl -f /tmp/ucms.dump
docker exec -e NEON_DIRECT_URL campus_db sh -c 'pg_restore --no-owner --no-acl --exit-on-error -d "$NEON_DIRECT_URL" /tmp/ucms.dump'
docker exec campus_db rm /tmp/ucms.dump
```

Then remove what should not ship (review `docs/DEPLOY_CLEANUP.sql` first; it previews counts, then deletes
demo accounts, `DEMO-` reports and all bookings, and ends in `ROLLBACK` until you change it to `COMMIT`):

```bash
docker cp docs/DEPLOY_CLEANUP.sql campus_db:/tmp/cleanup.sql
docker exec -e NEON_DIRECT_URL campus_db sh -c 'psql "$NEON_DIRECT_URL" -f /tmp/cleanup.sql'
```

Postgres client in the container is 16; Neon 16 or 17 both restore fine. Then run `python -m seed.seed_admin`
only if your local DB has no real admin you want to keep.

## c. Move uploads to Supabase (Option B, or any real photos)

Needed only if reports with photos exist. Copy the Docker upload volume to a folder, then:

```bash
docker run --rm -v uploads_data:/from -v "$PWD/uploads_export":/to alpine cp -a /from/. /to/   # volume name may carry the compose prefix: check `docker volume ls`
export UPLOAD_DIR="$PWD/uploads_export"
python -m seed.migrate_uploads_to_s3            # dry run
python -m seed.migrate_uploads_to_s3 --apply
```

Option A has no uploads, so skip this.

## d. Recommendation

Choose **Option A** for a student demo. It gives the real directory, societies, timetable, calendar and
map with no personal data, no test accounts, no orphaned photos and a known admin. Cost: nobody has an
account yet, so students register (turn `ALLOW_SELF_REGISTRATION=true` on Render for the demo, then off)
and faculty accounts are created by the admin. Choose **Option B** only if the local DB holds real accounts,
availability windows or reports you must keep; it is faster to a populated demo but copies everything
(password hashes, emails, bookings), needs the cleanup file, and makes the Supabase upload step mandatory.

## Push and deploy

```bash
cd ~/ucms-deploy
git status && git log --oneline dev..deploy-fixes     # review what goes out
git checkout dev && git merge --no-ff deploy-fixes && git push origin dev
```

1. Render: web service from branch `dev`, root `backend`, build `pip install -r requirements.txt`,
   start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, health path `/health`. Set the variables below,
   deploy, then open `https://unified-campus-tiet-api.onrender.com/health` (expect `{"status":"ok"}`).
2. Vercel: project from branch `dev`, root `frontend`, set `VITE_API_URL` **before** the build, deploy.
3. Open `https://ucms-tiet.vercel.app`, sign in as the admin.

### Environment variable names

- Render: `ENVIRONMENT`, `SECRET_KEY`, `DATABASE_URL` (Neon **pooled**), `CORS_ORIGINS`, `ALLOW_SELF_REGISTRATION`,
  `ACCESS_TOKEN_EXPIRE_MINUTES`, `IMAGE_STORAGE_BACKEND`, `S3_ENDPOINT_URL`, `S3_REGION`, `S3_BUCKET`,
  `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `MAX_UPLOAD_SIZE_MB`.
- Vercel: `VITE_API_URL` (`https://unified-campus-tiet-api.onrender.com`).
- Your terminal: `NEON_DIRECT_URL`, `DATABASE_URL`, `ENVIRONMENT`, `SECRET_KEY`, `CORS_ORIGINS`,
  `IMAGE_STORAGE_BACKEND`, the five `S3_*`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `UPLOAD_DIR` (step c).
