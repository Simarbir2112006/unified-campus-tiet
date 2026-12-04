import asyncio
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from sqlmodel import Session

from app.core.config import get_settings
from app.db.session import engine
from app.routers import auth, booking, calendar, campus_map, lost_found, professors, societies, timetable, users
from app.services.booking import sweep_completions, sweep_expirations

logger = logging.getLogger("app.booking_sweep")
SWEEP_INTERVAL_SECONDS = 300

settings = get_settings()

upload_path = Path(settings.upload_dir)
try:
    upload_path.mkdir(parents=True, exist_ok=True)
except Exception:
    # On Windows local dev without docker, fall back to a local uploads directory
    upload_path = Path(__file__).resolve().parent.parent / "uploads"
    upload_path.mkdir(parents=True, exist_ok=True)

async def _booking_sweep_loop():
    """Periodic backstop for appointment expiry/completion - lazy
    expiry-on-read (in the booking service) handles the common case, this
    just catches threads nobody has looked at recently."""
    while True:
        try:
            with Session(engine) as session:
                expired = sweep_expirations(session)
                completed = sweep_completions(session)
            if expired or completed:
                logger.info("booking sweep: expired=%d completed=%d", expired, completed)
        except Exception:
            logger.exception("booking sweep failed")
        await asyncio.sleep(SWEEP_INTERVAL_SECONDS)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Tables and seed data are owned by Alembic migrations and the seed
    # scripts (`alembic upgrade head`, `python -m seed.seed_admin`, etc.),
    # not created here.
    task = asyncio.create_task(_booking_sweep_loop())
    yield
    task.cancel()


app = FastAPI(
    title="Unified Campus Management System - TIET",
    lifespan=lifespan,
)

@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(), camera=(), microphone=()"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; "
        "script-src 'self' 'unsafe-inline'; "
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
        "font-src 'self' https://fonts.gstatic.com; "
        "img-src 'self' data: blob:; "
        "connect-src 'self' http://localhost:* http://127.0.0.1:* ws://localhost:* ws://127.0.0.1:*"
    )
    return response

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    # Auth is a bearer header, never a cookie, so credentialed CORS isn't needed.
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(auth.router)
app.include_router(professors.router)
app.include_router(societies.router)
app.include_router(lost_found.router)
app.include_router(timetable.router)
app.include_router(booking.router)
app.include_router(calendar.router)
app.include_router(campus_map.router)
app.include_router(users.router)

if upload_path.exists():
    app.mount("/uploads", StaticFiles(directory=str(upload_path)), name="uploads")


@app.get("/")
def root():
    return {"message": "UCMS API is running"}


@app.get("/health")
def health():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        database_status = "ok"
    except Exception:
        database_status = "error"

    return {"status": "ok", "database": database_status}
