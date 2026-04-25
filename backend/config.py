import os
from datetime import timedelta

BASE_DIR = os.path.abspath(os.path.dirname(__file__))

class Config:
    DEBUG = False
    SQLALCHEMY_TRACK_MODIFICATIONS = False   
    SECRET_KEY = os.getenv("SECRET_KEY") or "dev-secret-key"
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY") or "jwt-dev-secret"
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=24)

    # ---------------- DATABASE (SQLite default) ----------------
    # Defaults to SQLite so the app works without PostgreSQL
    SQLALCHEMY_DATABASE_URI = os.getenv(
        "DATABASE_URL",
        f"sqlite:///{os.path.join(BASE_DIR, 'app.db')}"
    )

    # ---------------- Redis cache (optional) ----------------
    CACHE_TYPE = "RedisCache"
    CACHE_DEFAULT_TIMEOUT = 30
    CACHE_REDIS_HOST = os.getenv("REDIS_HOST", "localhost")
    CACHE_REDIS_PORT = int(os.getenv("REDIS_PORT", 6379))

    # ---------------- Celery ----------------
    CELERY_BROKER_URL = os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/0")
    CELERY_RESULT_BACKEND = os.getenv("CELERY_RESULT_BACKEND", "redis://localhost:6379/0")

    # ---------------- Timezone (IST for India) ----------------
    TIMEZONE = os.getenv("TIMEZONE", "Asia/Kolkata")

    # ---------------- CORS ----------------
    CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:3000")


class LocalDevelopmentConfig(Config):
    DEBUG = True
