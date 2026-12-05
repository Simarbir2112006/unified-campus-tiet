import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlmodel import Session

from app.core.config import get_settings
from app.core.security import is_guest_token
from app.core.storage import get_photo
from app.db.session import engine
from app.routers import auth, booking, calendar, campus_map, lost_found, professors, societies, timetable, users
from app.services.booking import sweep_completions, sweep_expirations

logger = logging.getLogger("app.booking_sweep")
SWEEP_INTERVAL_SECONDS = 300

settings = get_settings()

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
    # not created here. Image storage is configured via provider-neutral S3
    # settings and may point at Supabase Storage.
    task = asyncio.create_task(_booking_sweep_loop())
    yield
    task.cancel()


app = FastAPI(
    title="Unified Campus Management System - TIET",
    lifespan=lifespan,
    docs_url=None if settings.environment == "production" else "/docs",
    redoc_url=None if settings.environment == "production" else "/redoc",
    openapi_url=None if settings.environment == "production" else "/openapi.json",
)

SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})
GUEST_READ_ONLY_DETAIL = "Guests have read-only access. Sign in to do this."


# Default-deny for guests: runs before routing and before any request body is
# read, so every route (present and future) is covered without per-route code.
# Registered before add_security_headers and CORS so both still wrap the 403.
@app.middleware("http")
async def guests_are_read_only(request: Request, call_next):
    if request.method not in SAFE_METHODS and is_guest_token(request.headers.get("authorization")):
        return JSONResponse(status_code=403, content={"detail": GUEST_READ_ONLY_DETAIL})
    return await call_next(request)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(), camera=(), microphone=()"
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

@app.get("/uploads/{filename}", include_in_schema=False)
def uploaded_photo(filename: str):
    return get_photo(filename)


@app.get("/")
def root():
    return {"message": "UCMS API is running"}


@app.get("/health")
def health():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except Exception:
        return JSONResponse(status_code=503, content={"status": "unavailable"})

    return JSONResponse(status_code=200, content={"status": "ok"})
