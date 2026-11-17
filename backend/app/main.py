from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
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
