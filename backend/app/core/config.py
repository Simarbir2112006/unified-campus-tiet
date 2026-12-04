from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEV_SECRET_KEY = "ucms-secret-key-tiet-thapar-campus-2026"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    environment: str = "development"
    database_url: str = "postgresql://postgres:postgres@db:5432/campus_db"
    cors_origins: str = "http://localhost:5173"

    upload_dir: str = "/data/uploads"
    max_upload_size_mb: int = 5

    # Auth configuration
    secret_key: str = DEV_SECRET_KEY
    access_token_expire_minutes: int = 60 * 24  # 24 hours
    # /auth/refresh keeps extending a session, but never past this many days
    # after the original sign-in.
    max_session_days: int = 7

    # Real admin account, seeded by `python -m seed.seed_admin`. Empty by
    # default - must be set explicitly in .env, never committed.
    admin_email: str = ""
    admin_password: str = ""
    admin_name: str = "Admin"

    @model_validator(mode="after")
    def _real_secret_in_production(self):
        # The dev default is in the public repo: signing production tokens with it would let anyone forge them.
        if self.environment == "production" and (self.secret_key == DEV_SECRET_KEY or len(self.secret_key) < 32):
            raise ValueError("SECRET_KEY must be set to a random value of at least 32 characters in production")
        return self

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
