from functools import lru_cache
from ipaddress import ip_address
from urllib.parse import urlsplit

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEV_DATABASE_URL = "postgresql://postgres:postgres@db:5432/campus_db"
DEV_SECRET_KEY = "ucms-secret-key-tiet-thapar-campus-2026"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    environment: str = "development"
    database_url: str = DEV_DATABASE_URL
    cors_origins: str = "http://localhost:5173"
    allow_self_registration: bool = True
    image_storage_backend: str = "local"

    upload_dir: str = "/data/uploads"
    max_upload_size_mb: int = Field(default=5, gt=0)
    s3_endpoint_url: str = ""
    s3_bucket: str = ""
    s3_access_key_id: SecretStr = SecretStr("")
    s3_secret_access_key: SecretStr = SecretStr("")
    s3_region: str = ""

    # Auth configuration
    secret_key: str = DEV_SECRET_KEY
    access_token_expire_minutes: int = 60 * 24
    max_session_days: int = 7

    # Read-only guest sessions (POST /auth/guest). Off unless explicitly enabled.
    allow_guest_login: bool = False
    guest_session_minutes: int = Field(default=60, gt=0)

    # Set only for the explicit seed.seed_admin command.
    admin_email: str = ""
    admin_password: str = ""
    admin_name: str = "Admin"

    @model_validator(mode="before")
    @classmethod
    def _normalize_environment_and_registration_default(cls, values):
        if isinstance(values, dict):
            values = values.copy()
            environment = str(values.get("environment", "development")).strip().lower()
            values["environment"] = environment
            if "allow_self_registration" not in values:
                values["allow_self_registration"] = environment != "production"
        return values

    @model_validator(mode="after")
    def _validate_production_configuration(self):
        if self.environment != "production":
            return self

        if self.secret_key == DEV_SECRET_KEY or len(self.secret_key.strip()) < 32:
            raise ValueError("SECRET_KEY must be set to a random value of at least 32 characters in production")

        try:
            database_url = urlsplit(self.database_url)
            valid_database_url = (
                database_url.scheme in ("postgresql", "postgresql+psycopg2")
                and bool(database_url.hostname)
                and bool(database_url.username)
                and bool(database_url.password)
                and bool(database_url.path.strip("/"))
            )
            database_host = (database_url.hostname or "").lower().rstrip(".")
            if database_host in ("localhost", "db"):
                valid_database_url = False
            else:
                try:
                    valid_database_url = valid_database_url and not ip_address(database_host).is_loopback
                except ValueError:
                    pass
        except ValueError:
            valid_database_url = False
        if not valid_database_url or self.database_url == DEV_DATABASE_URL:
            raise ValueError("DATABASE_URL must be a configured PostgreSQL URL in production")

        origins = self.cors_origin_list
        if not origins:
            raise ValueError("CORS_ORIGINS must contain the deployed frontend origin in production")
        for origin in origins:
            try:
                parsed = urlsplit(origin)
                hostname = parsed.hostname
                valid_origin = (
                    parsed.scheme == "https"
                    and bool(hostname)
                    and hostname != "*"
                    and parsed.username is None
                    and parsed.password is None
                    and parsed.path == ""
                    and not parsed.query
                    and not parsed.fragment
                )
                try:
                    is_loopback = bool(hostname and ip_address(hostname).is_loopback)
                except ValueError:
                    is_loopback = False
            except ValueError:
                valid_origin = False
                is_loopback = False
                hostname = None

            if not valid_origin or not hostname:
                raise ValueError("CORS_ORIGINS must contain valid HTTPS origins in production")
            if is_loopback or hostname.lower() == "localhost" or hostname.lower().endswith(".localhost"):
                raise ValueError("CORS_ORIGINS must not contain localhost origins in production")

        if self.image_storage_backend != "s3":
            raise ValueError("IMAGE_STORAGE_BACKEND must be 's3' in production")

        try:
            endpoint = urlsplit(self.s3_endpoint_url)
            valid_endpoint = (
                endpoint.scheme == "https"
                and bool(endpoint.hostname)
                and endpoint.username is None
                and endpoint.password is None
                and endpoint.path in ("", "/", "/storage/v1/s3")
                and not endpoint.query
                and not endpoint.fragment
            )
        except ValueError:
            valid_endpoint = False
        if (
            not valid_endpoint
            or not self.s3_bucket
            or not self.s3_region
            or not self.s3_access_key_id.get_secret_value()
            or not self.s3_secret_access_key.get_secret_value()
        ):
            raise ValueError("S3 endpoint, region, bucket, access key ID, and secret access key are required in production")
        return self

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
