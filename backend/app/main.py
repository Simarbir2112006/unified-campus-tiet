from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from sqlmodel import SQLModel, Session

from app.core.config import get_settings
from app.db.session import engine
from app.routers import auth, lost_found, professors
from app.routers.auth import seed_developer_account

settings = get_settings()

upload_path = Path(settings.upload_dir)
try:
    upload_path.mkdir(parents=True, exist_ok=True)
except Exception:
    # On Windows local dev without docker, fall back to a local uploads directory
    upload_path = Path(__file__).resolve().parent.parent / "uploads"
    upload_path.mkdir(parents=True, exist_ok=True)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ensure tables exist and seed developer account
    try:
        SQLModel.metadata.create_all(engine)
        with Session(engine) as session:
            seed_developer_account(session)
    except Exception as e:
        print(f"Lifespan DB setup warning: {e}")
    yield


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
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(professors.router)
app.include_router(lost_found.router)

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
