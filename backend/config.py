import os
from datetime import timedelta
from dotenv import load_dotenv

BASE_DIR = os.path.abspath(os.path.dirname(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))


def _normalize_database_url(url: str) -> str:
    """Normalize postgres:// URLs to postgresql:// for SQLAlchemy 2.0 compatibility."""
    if url.startswith("postgres://"):
        return "postgresql://" + url[len("postgres://"):]
    return url


def _env_bool(name: str, default: bool = False) -> bool:
    """Parse a boolean environment variable with fallback default."""
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in ("1", "true", "yes", "on")


class Config:
    DEBUG = False
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    IS_PRODUCTION = (
        os.getenv("FLASK_ENV", "").strip().lower() == "production"
        or os.getenv("APP_ENV", "").strip().lower() == "production"
        or os.getenv("RENDER", "").strip().lower() == "true"
    )

    SECRET_KEY = os.getenv("SECRET_KEY") or "dev-secret-key"
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY") or "jwt-dev-secret"
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=24)

    # ---------------- DATABASE (SQLite default) ----------------
    # Defaults to SQLite so the app works without PostgreSQL
    SQLALCHEMY_DATABASE_URI = _normalize_database_url(
        os.getenv("DATABASE_URL") or f"sqlite:///{os.path.join(BASE_DIR, 'app.db')}"
    )
    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_pre_ping": True,
        "pool_recycle": 300,
    }

    # ---------------- Redis cache (optional) ----------------
    CACHE_TYPE = "RedisCache"
    CACHE_DEFAULT_TIMEOUT = 30
    CACHE_REDIS_HOST = os.getenv("REDIS_HOST", "localhost")
    CACHE_REDIS_PORT = int(os.getenv("REDIS_PORT", 6379))

    # ---------------- Celery ----------------
    CELERY_BROKER_URL = (
        os.getenv("CELERY_BROKER_URL")
        or os.getenv("REDIS_URL")
        or "redis://localhost:6379/0"
    )
    CELERY_RESULT_BACKEND = (
        os.getenv("CELERY_RESULT_BACKEND")
        or os.getenv("REDIS_URL")
        or "redis://localhost:6379/0"
    )

    # ---------------- Timezone (IST for India) ----------------
    TIMEZONE = os.getenv("TIMEZONE", "Asia/Kolkata")

    # ---------------- CORS ----------------
    CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:3000")

    # ---------------- Feature / Diagnostic Flags ----------------
    ENABLE_DEBUG_ENDPOINTS = _env_bool("ENABLE_DEBUG_ENDPOINTS", False)
    ENABLE_SWAGGER_DOCS = _env_bool("ENABLE_SWAGGER_DOCS", False)


class LocalDevelopmentConfig(Config):
    DEBUG = True
