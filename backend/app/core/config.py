from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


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
    secret_key: str = "ucms-secret-key-tiet-thapar-campus-2026"
    access_token_expire_minutes: int = 60 * 24  # 24 hours

    # Real admin account, seeded by `python -m seed.seed_admin`. Empty by
    # default - must be set explicitly in .env, never committed.
    admin_email: str = ""
    admin_password: str = ""
    admin_name: str = "Admin"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
