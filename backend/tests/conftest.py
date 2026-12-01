"""
Central pytest configuration for the ChemMastery backend.

Provides:
- TestConfig with an in-memory SQLite database
- Fixtures for Flask app, test client, DB session
- Pre-created teacher/student JWT tokens and a sample coaching class
"""

import pytest
import uuid
from datetime import datetime, timezone

from sqlalchemy.pool import StaticPool
from werkzeug.security import generate_password_hash

from app import create_app
from config import Config
from extensions import db as _db


# ── Test Configuration ──────────────────────────────────────────────

class TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_ENGINE_OPTIONS = {
        "poolclass": StaticPool,
        "connect_args": {"check_same_thread": False},
    }
    JWT_SECRET_KEY = "test-jwt-secret-key-at-least-32-bytes-long"
    SECRET_KEY = "test-secret"
    WTF_CSRF_ENABLED = False
    SERVER_NAME = "localhost"
    CELERY_TASK_ALWAYS_EAGER = True
    CELERY_TASK_EAGER_PROPAGATES = False


# ── App & DB Fixtures ───────────────────────────────────────────────

@pytest.fixture()
def app():
    """Create a fresh Flask app + in-memory DB for every test."""
    application = create_app(config_class=TestConfig)

    with application.app_context():
        _db.create_all()

        # Seed the three required roles
        from models import Role
        for role_name in ("teacher", "student", "parent"):
            _db.session.add(Role(name=role_name))
        _db.session.commit()

    yield application

    with application.app_context():
        _db.session.remove()
        _db.drop_all()


@pytest.fixture()
def client(app):
    """Flask test client bound to the app."""
    return app.test_client()


# ── Helper: create a user & return a JWT ────────────────────────────

def _make_user(app, *, name, email, password, role_name, class_id=None):
    """Insert a user and return a JWT access token."""
    from models import User, Role
    from flask_jwt_extended import create_access_token

    with app.app_context():
        role = Role.query.filter_by(name=role_name).first()
        user = User(
            name=name,
            email=email,
            password_hash=generate_password_hash(password),
            role=role,
            class_id=class_id,
        )
        _db.session.add(user)
        _db.session.flush()

        token = create_access_token(
            identity=str(user.id),
            additional_claims={"role": role_name},
        )
        _db.session.commit()
        return token, user.id


# ── Convenience Fixtures ────────────────────────────────────────────

@pytest.fixture()
def sample_class(app):
    """Create a coaching class and return its id."""
    from models import CoachingClass

    with app.app_context():
        cc = CoachingClass(class_name="JEE Advanced Batch 1")
        _db.session.add(cc)
        _db.session.flush()
        class_id = cc.id
        _db.session.commit()
        return class_id


@pytest.fixture()
def teacher_token(app):
    """Return (token, user_id) for a teacher user."""
    tag = uuid.uuid4().hex[:8]
    token, uid = _make_user(
        app,
        name="Test Teacher",
        email=f"teacher-{tag}@study.com",
        password="TeacherPass123",
        role_name="teacher",
    )
    return token, uid


@pytest.fixture()
def student_token(app, sample_class):
    """Return (token, user_id) for a student assigned to sample_class."""
    tag = uuid.uuid4().hex[:8]
    token, uid = _make_user(
        app,
        name="Test Student",
        email=f"student-{tag}@study.com",
        password="StudentPass123",
        role_name="student",
        class_id=sample_class,
    )
    return token, uid


@pytest.fixture()
def parent_token(app, student_token):
    """Return (token, user_id) for a parent linked to the test student."""
    from models import User

    _, student_id = student_token
    tag = uuid.uuid4().hex[:8]
    token, uid = _make_user(
        app,
        name="Test Parent",
        email=f"parent-{tag}@study.com",
        password="ParentPass123",
        role_name="parent",
    )
    # Link student to parent
    with app.app_context():
        student = _db.session.get(User, student_id)
        student.parent_id = uid
        _db.session.commit()
    return token, uid
