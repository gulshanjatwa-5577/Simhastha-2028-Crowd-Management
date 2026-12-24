"""Application configuration loaded strictly from environment variables.

Supports SQLite out of the box and can switch to PostgreSQL simply by
updating the ``DATABASE_URL`` environment variable.
"""

from pathlib import Path
import os

from dotenv import load_dotenv

# Resolve project root (<repo>/) regardless of current working directory.
BASE_DIR = Path(__file__).resolve().parent.parent

# Load variables from local .env if present (never overrides real env vars).
load_dotenv(BASE_DIR / ".env")


def _normalize_database_url(raw_url: str) -> str:
    """Resolve relative SQLite file URLs against the project root.

    Flask-SQLAlchemy resolves relative ``sqlite:///`` paths against
    ``app.instance_path`` by default. Resolving them against ``BASE_DIR``
    ensures ``sqlite:///backend/simhastha_2028.db`` always points to the
    same file whether started from root or ``backend/``.

    Non-SQLite URLs (e.g., PostgreSQL) and in-memory SQLite URLs are
    returned unchanged.
    """
    prefix = "sqlite:///"
    if not raw_url.startswith(prefix):
        return raw_url

    db_path = raw_url[len(prefix):]
    if db_path == ":memory:" or db_path.startswith("/") or (
        len(db_path) >= 2 and db_path[1] == ":"
    ):
        return raw_url

    resolved = (BASE_DIR / db_path).resolve()
    resolved.parent.mkdir(parents=True, exist_ok=True)
    return f"{prefix}{resolved.as_posix()}"


def _parse_bool(value: str | None, default: bool = False) -> bool:
    """Parse common boolean strings from environment variables."""
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _parse_cors_origins(value: str | None) -> str | list[str]:
    """Parse comma-separated CORS origins, defaulting to '*' for local dev."""
    if not value or value.strip() == "*":
        return "*"
    return [origin.strip() for origin in value.split(",") if origin.strip()]


class Config:
    """Central Flask configuration object populated from env vars."""

    SECRET_KEY: str | None = os.getenv("SECRET_KEY")
    CCTV_API_KEY: str | None = os.getenv("CCTV_API_KEY")
    ADMIN_DEFAULT_PASSWORD: str | None = os.getenv("ADMIN_DEFAULT_PASSWORD")

    SQLALCHEMY_DATABASE_URI: str = _normalize_database_url(
        os.getenv("DATABASE_URL", "sqlite:///backend/simhastha_2028.db")
    )
    SQLALCHEMY_TRACK_MODIFICATIONS: bool = False

    DEBUG: bool = _parse_bool(os.getenv("FLASK_DEBUG"), default=False)
    CORS_ORIGINS: str | list[str] = _parse_cors_origins(
        os.getenv("CORS_ORIGINS")
    )
    AUTH_TOKEN_MAX_AGE_SECONDS: int = int(
        os.getenv("AUTH_TOKEN_MAX_AGE_SECONDS", "28800")
    )
    MAX_CONTENT_LENGTH: int = 2 * 1024 * 1024  # 2 MB JSON request limit

    @classmethod
    def validate(cls) -> None:
        """Fail fast if required signing secrets are missing."""
        if not cls.SECRET_KEY:
            raise RuntimeError(
                "SECRET_KEY environment variable is required. "
                "Set it in your local .env file (see .env.example)."
            )
