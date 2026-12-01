"""Tests for production deployment hardening, health checks, and secret/debug gating."""

import pytest
from flask_jwt_extended import create_access_token
from sqlalchemy.pool import StaticPool
from werkzeug.security import generate_password_hash

from app import create_app
from celery_app.celery_factory import _redis_ssl_options
from config import Config, _normalize_database_url
from extensions import db as _db
from models import Role, User


def test_health_endpoint_returns_ok(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.get_json() == {"status": "ok"}


def test_normalize_database_url_converts_postgres_scheme():
    assert (
        _normalize_database_url("postgres://user:pass@host:5432/chem")
        == "postgresql://user:pass@host:5432/chem"
    )
    assert (
        _normalize_database_url("postgresql://user:pass@host:5432/chem")
        == "postgresql://user:pass@host:5432/chem"
    )
    assert _normalize_database_url("sqlite:///app.db") == "sqlite:///app.db"


def test_production_rejects_weak_secrets():
    class WeakProdConfig(Config):
        IS_PRODUCTION = True
        TESTING = False
        DEBUG = False
        SECRET_KEY = "dev-secret-key"
        JWT_SECRET_KEY = "short"
        SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"

    with pytest.raises(RuntimeError, match="strong SECRET_KEY and JWT_SECRET_KEY"):
        create_app(config_class=WeakProdConfig)


def test_production_gates_debug_docs_and_formats_validation_error():
    class StrongProdConfig(Config):
        IS_PRODUCTION = True
        TESTING = False
        DEBUG = False
        SECRET_KEY = "a" * 40
        JWT_SECRET_KEY = "b" * 40
        ENABLE_DEBUG_ENDPOINTS = False
        ENABLE_SWAGGER_DOCS = False
        SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
        SQLALCHEMY_ENGINE_OPTIONS = {
            "poolclass": StaticPool,
            "connect_args": {"check_same_thread": False},
        }
        CELERY_TASK_ALWAYS_EAGER = True

    prod_app = create_app(config_class=StrongProdConfig)

    with prod_app.app_context():
        _db.create_all()
        role = Role(name="student")
        _db.session.add(role)
        _db.session.flush()
        user = User(
            name="Prod Student",
            email="prod-student@example.com",
            password_hash=generate_password_hash("StrongPass123!"),
            role=role,
        )
        _db.session.add(user)
        _db.session.commit()
        token = create_access_token(
            identity=str(user.id),
            additional_claims={"role": "student"},
        )

    client = prod_app.test_client()

    # Debug endpoint and Swagger docs must be disabled in production
    assert client.get("/api/debug/timezone").status_code == 404
    assert client.get("/api/docs").status_code == 404

    # Marshmallow ValidationError should return 400 JSON rather than 500
    resp = client.put(
        "/api/profile/",
        json={"name": ""},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 400
    body = resp.get_json()
    assert body["message"] == "Validation error"
    assert "errors" in body

    with prod_app.app_context():
        _db.session.remove()
        _db.drop_all()


def test_redis_ssl_options_helper():
    assert _redis_ssl_options("redis://localhost:6379/0") is None
    assert _redis_ssl_options("rediss://default:pass@upstash.io:6379/0") is not None
    assert _redis_ssl_options("rediss://host:6379/0?ssl_cert_reqs=CERT_NONE") is None
