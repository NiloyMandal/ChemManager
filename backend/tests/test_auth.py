"""Tests for /api/auth/login and /api/auth/register endpoints."""

import json
import pytest
from werkzeug.security import generate_password_hash


def _post_json(client, url, data, token=None):
    """Helper to POST JSON and return the response."""
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(url, data=json.dumps(data), headers=headers)


def _seed_user(app, email, password, role_name="teacher"):
    """Insert a user directly so we know the exact credentials for login tests."""
    from extensions import db
    from models import User, Role
    with app.app_context():
        role = Role.query.filter_by(name=role_name).first()
        user = User(
            name="Seeded User",
            email=email,
            password_hash=generate_password_hash(password),
            role=role,
        )
        db.session.add(user)
        db.session.commit()


# ── Login Tests ─────────────────────────────────────────────────────

class TestLogin:

    def test_login_success(self, app, client):
        """Valid credentials return 200 with token, email, role, id, name."""
        _seed_user(app, "loginok@test.com", "CorrectPass")
        resp = _post_json(client, "/api/auth/login", {
            "email": "loginok@test.com",
            "password": "CorrectPass",
        })
        assert resp.status_code == 200
        body = resp.get_json()
        assert "token" in body
        assert body["email"] == "loginok@test.com"
        assert body["role"] == "teacher"
        assert "id" in body
        assert "name" in body

    def test_login_user_not_found(self, client):
        """Non-existent email returns 401 (generic error to prevent user enumeration)."""
        resp = _post_json(client, "/api/auth/login", {
            "email": "nobody@study.com",
            "password": "whatever",
        })
        assert resp.status_code == 401

    def test_login_wrong_password(self, app, client):
        """Existing user with wrong password returns 401 (generic error to prevent user enumeration)."""
        _seed_user(app, "wrongpw@test.com", "RealPassword")
        resp = _post_json(client, "/api/auth/login", {
            "email": "wrongpw@test.com",
            "password": "WrongPassword",
        })
        assert resp.status_code == 401


# ── Register Tests ──────────────────────────────────────────────────

class TestRegister:

    def test_register_student_success(self, client):
        """Registering a new student returns 201."""
        resp = _post_json(client, "/api/auth/register", {
            "name": "New Student",
            "email": "newstudent@study.com",
            "password": "securepass",
            "role": "student",
            "phone": "9876543210",
        })
        assert resp.status_code == 201
        body = resp.get_json()
        assert "message" in body

    def test_register_duplicate_email(self, app, client):
        """Registering with an email that already exists returns 409."""
        _seed_user(app, "dup@test.com", "pass123", "student")
        resp = _post_json(client, "/api/auth/register", {
            "name": "Duplicate",
            "email": "dup@test.com",
            "password": "securepass",
            "role": "student",
            "phone": "9876543210",
        })
        assert resp.status_code == 409

    def test_register_as_teacher_forbidden(self, client):
        """Cannot self-register as a teacher — rejected by schema validation (400)."""
        resp = _post_json(client, "/api/auth/register", {
            "name": "Sneaky Teacher",
            "email": "sneaky@study.com",
            "password": "securepass",
            "role": "teacher",
            "phone": "9876543210",
        })
        assert resp.status_code == 400

    def test_register_invalid_role(self, client):
        """Registering with a non-existent role returns 400."""
        resp = _post_json(client, "/api/auth/register", {
            "name": "Bad Role",
            "email": "badrole@study.com",
            "password": "securepass",
            "role": "superadmin",
            "phone": "9876543210",
        })
        assert resp.status_code == 400

    def test_register_missing_phone(self, client):
        """Registering without phone returns 400."""
        resp = _post_json(client, "/api/auth/register", {
            "name": "No Phone",
            "email": "nophone@study.com",
            "password": "securepass",
            "role": "student",
        })
        assert resp.status_code == 400

    def test_register_invalid_phone(self, client):
        """Registering with a too-short phone number returns 400."""
        resp = _post_json(client, "/api/auth/register", {
            "name": "Short Phone",
            "email": "shortphone@study.com",
            "password": "securepass",
            "role": "student",
            "phone": "123",
        })
        assert resp.status_code == 400

    def test_register_parent_success(self, client):
        """Registering a new parent with phone returns 201."""
        resp = _post_json(client, "/api/auth/register", {
            "name": "New Parent",
            "email": "newparent@study.com",
            "password": "securepass",
            "role": "parent",
            "phone": "+91 9876543210",
        })
        assert resp.status_code == 201

    def test_login_missing_fields(self, client):
        """Login with empty body returns 400 with validation errors."""
        resp = _post_json(client, "/api/auth/login", {})
        assert resp.status_code == 400
