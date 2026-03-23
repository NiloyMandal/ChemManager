"""Edge-case and error-state tests.

Covers:
- Accessing protected routes without / with malformed tokens
- Invalid input validation (Marshmallow)
- Role mismatch on endpoints
"""

import json
import pytest


def _post_json(client, url, data, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(url, data=json.dumps(data), headers=headers)


def _get(client, url, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(url, headers=headers)


# ── Token / Auth Edge Cases ─────────────────────────────────────────

class TestTokenEdgeCases:

    def test_protected_route_without_token(self, client):
        """Accessing a JWT-protected endpoint with no token returns 401."""
        resp = _get(client, "/api/attendance/stats")
        assert resp.status_code == 401

    def test_protected_route_malformed_token(self, client):
        """A garbage Bearer token returns 422 (unprocessable)."""
        resp = client.get(
            "/api/attendance/stats",
            headers={"Authorization": "Bearer this.is.not.a.valid.jwt"},
        )
        assert resp.status_code == 422


# ── Input Validation Edge Cases ─────────────────────────────────────

class TestInputValidation:

    def test_register_empty_name(self, client):
        """Registering with an empty name returns 400."""
        resp = _post_json(client, "/api/auth/register", {
            "name": "",
            "email": "emptyname@study.com",
            "password": "securepass",
            "role": "student",
        })
        assert resp.status_code == 400

    def test_register_invalid_email(self, client):
        """Registering with a malformed email returns 400."""
        resp = _post_json(client, "/api/auth/register", {
            "name": "Bad Email",
            "email": "not-an-email",
            "password": "securepass",
            "role": "student",
        })
        assert resp.status_code == 400

    def test_create_session_missing_class_id(self, client, teacher_token):
        """Creating an attendance session without class_id raises ValidationError."""
        from marshmallow.exceptions import ValidationError
        token, _ = teacher_token
        with pytest.raises(ValidationError):
            _post_json(client, "/api/attendance/session", {}, token=token)


# ── Role Mismatch Edge Cases ────────────────────────────────────────

class TestRoleMismatch:

    def test_teacher_cannot_mark_attendance(self, client, teacher_token):
        """Teachers cannot mark attendance (student-only) — 403."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/attendance/mark", {
            "qr_token": "any-token",
        }, token=token)
        assert resp.status_code == 403
