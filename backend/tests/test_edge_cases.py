"""Edge-case and error-state tests.

Covers:
- Accessing protected routes without / with malformed tokens
- Invalid input validation (Marshmallow)
- Role mismatch on endpoints across all modules
- Not-found / boundary conditions
"""

import json
import pytest


def _post_json(client, url, data, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(url, data=json.dumps(data), headers=headers)


def _put_json(client, url, data, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.put(url, data=json.dumps(data), headers=headers)


def _get(client, url, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(url, headers=headers)


def _delete(client, url, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.delete(url, headers=headers)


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

    def test_no_auth_header_at_all(self, client):
        """No Authorization header at all returns 401."""
        resp = client.get("/api/profile/")
        assert resp.status_code == 401

    def test_empty_bearer_token(self, client):
        """Empty Bearer value returns error."""
        resp = client.get(
            "/api/profile/",
            headers={"Authorization": "Bearer "},
        )
        assert resp.status_code in (401, 422)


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

    def test_register_missing_password(self, client):
        """Registering without a password returns 400."""
        resp = _post_json(client, "/api/auth/register", {
            "name": "No Pass",
            "email": "nopass@study.com",
            "role": "student",
        })
        assert resp.status_code == 400

    def test_register_unknown_role(self, client):
        """Registering with a non-existent role returns 400."""
        resp = _post_json(client, "/api/auth/register", {
            "name": "Unknown Role",
            "email": "unknownrole@study.com",
            "password": "securepass",
            "role": "admin",
        })
        assert resp.status_code == 400

    def test_register_duplicate_email(self, client):
        """Registering with an already-used email returns 409."""
        payload = {
            "name": "First User",
            "email": "dup@study.com",
            "password": "securepass",
            "role": "student",
            "phone": "1234567890",
        }
        resp = _post_json(client, "/api/auth/register", payload)
        assert resp.status_code == 201

        resp = _post_json(client, "/api/auth/register", payload)
        assert resp.status_code == 409

    def test_login_wrong_password(self, client):
        """Login with wrong password returns 401."""
        _post_json(client, "/api/auth/register", {
            "name": "Login Test",
            "email": "logintest@study.com",
            "password": "correctpass",
            "role": "student",
        })
        resp = _post_json(client, "/api/auth/login", {
            "email": "logintest@study.com",
            "password": "wrongpass",
        })
        assert resp.status_code == 401

    def test_login_nonexistent_email(self, client):
        """Login with non-existent email returns 401."""
        resp = _post_json(client, "/api/auth/login", {
            "email": "nobody@study.com",
            "password": "anything",
        })
        assert resp.status_code == 401

    def test_create_assignment_missing_title(self, client, teacher_token):
        """Creating an assignment without title raises ValidationError."""
        from marshmallow import ValidationError as MarshmallowValidationError
        token, _ = teacher_token
        with pytest.raises(MarshmallowValidationError):
            _post_json(client, "/api/assignments", {
                "level": 1,
            }, token=token)

    def test_create_coaching_empty_name(self, client, teacher_token):
        """Creating a batch with empty name is accepted (no min-length)."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/coaching", {
            "class_name": "",
        }, token=token)
        assert resp.status_code == 201

    def test_create_experiment_invalid_difficulty(self, client, teacher_token):
        """Creating experiment with difficulty > 5 raises ValidationError."""
        from marshmallow import ValidationError as MarshmallowValidationError
        token, _ = teacher_token
        with pytest.raises(MarshmallowValidationError):
            _post_json(client, "/api/simulation/experiments", {
                "title": "Bad Exp",
                "description": "Test",
                "difficulty_level": 10,
                "simulation_config": {},
            }, token=token)


# ── Role Mismatch Edge Cases ────────────────────────────────────────

class TestRoleMismatch:

    def test_teacher_cannot_mark_attendance(self, client, teacher_token):
        """Teachers cannot mark attendance (student-only) — 403."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/attendance/mark", {
            "qr_token": "any-token",
        }, token=token)
        assert resp.status_code == 403

    def test_student_cannot_create_assignment(self, client, student_token):
        """Students cannot create assignments — 403."""
        token, _ = student_token
        resp = _post_json(client, "/api/assignments", {
            "title": "Hack Quiz", "level": 1,
        }, token=token)
        assert resp.status_code == 403

    def test_student_cannot_create_fee(self, client, student_token):
        """Students cannot create fee records — 403."""
        token, _ = student_token
        resp = _post_json(client, "/api/fees", {
            "student_id": 1, "total_amount": 1000.0,
        }, token=token)
        assert resp.status_code == 403

    def test_student_cannot_create_announcement(self, client, student_token):
        """Students cannot post announcements — 403."""
        token, _ = student_token
        resp = _post_json(client, "/api/announcements", {
            "title": "Hack Announcement", "body": "test",
        }, token=token)
        assert resp.status_code == 403

    def test_parent_cannot_create_experiment(self, client, parent_token):
        """Parents cannot create experiments — 403."""
        token, _ = parent_token
        resp = _post_json(client, "/api/simulation/experiments", {
            "title": "Parent Exp", "description": "test",
            "difficulty_level": 1, "simulation_config": {},
        }, token=token)
        assert resp.status_code == 403

    def test_student_cannot_access_attendance_stats(self, client, student_token):
        """Students cannot view attendance stats — 403."""
        token, _ = student_token
        resp = _get(client, "/api/attendance/stats", token)
        assert resp.status_code == 403

    def test_parent_cannot_list_students(self, client, parent_token):
        """Parent cannot access student management — 403."""
        token, _ = parent_token
        resp = _get(client, "/api/students/all", token)
        assert resp.status_code == 403

    def test_student_cannot_delete_coaching_class(self, client, student_token, sample_class):
        """Students cannot delete coaching classes — 403."""
        token, _ = student_token
        resp = _delete(client, f"/api/coaching/{sample_class}", token)
        assert resp.status_code == 403

    def test_student_cannot_access_today_schedule(self, client, student_token):
        """Students cannot access today-schedule (teacher-only) — 403."""
        token, _ = student_token
        resp = _get(client, "/api/attendance/today-schedule", token)
        assert resp.status_code == 403

    def test_student_cannot_access_active_session(self, client, student_token):
        """Students cannot access active-session (teacher-only) — 403."""
        token, _ = student_token
        resp = _get(client, "/api/attendance/active-session", token)
        assert resp.status_code == 403

    def test_student_cannot_list_parents(self, client, student_token):
        """Students cannot list parent users — 403."""
        token, _ = student_token
        resp = _get(client, "/api/students/parents", token)
        assert resp.status_code == 403

    def test_student_cannot_access_children(self, client, student_token):
        """Students cannot access /children endpoint — 403."""
        token, _ = student_token
        resp = _get(client, "/api/profile/children", token)
        assert resp.status_code == 403

    def test_teacher_cannot_view_performance(self, client, teacher_token):
        """Teachers cannot access performance endpoint — 403."""
        token, _ = teacher_token
        resp = _get(client, "/api/performance", token)
        assert resp.status_code == 403


# ── Not Found Edge Cases ────────────────────────────────────────────

class TestNotFound:

    def test_get_nonexistent_student(self, client, teacher_token):
        """Getting a non-existent student returns 404."""
        token, _ = teacher_token
        resp = _get(client, "/api/students/99999", token)
        assert resp.status_code == 404

    def test_get_nonexistent_fee(self, client, teacher_token):
        """Getting a non-existent fee returns 404."""
        token, _ = teacher_token
        resp = _get(client, "/api/fees/99999", token)
        assert resp.status_code == 404

    def test_delete_nonexistent_coaching_class(self, client, teacher_token):
        """Deleting a non-existent coaching class returns 404."""
        token, _ = teacher_token
        resp = _delete(client, "/api/coaching/99999", token)
        assert resp.status_code == 404

    def test_close_nonexistent_session(self, client, teacher_token):
        """Closing a non-existent attendance session returns 404."""
        token, _ = teacher_token
        resp = client.put(
            "/api/attendance/session/99999/close",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert resp.status_code == 404

    def test_view_nonexistent_session(self, client, teacher_token):
        """Viewing a non-existent attendance session returns 404."""
        token, _ = teacher_token
        resp = _get(client, "/api/attendance/session/99999", token)
        assert resp.status_code == 404

    def test_delete_nonexistent_model3d(self, client, teacher_token):
        """Deleting a non-existent 3D model returns 404."""
        token, _ = teacher_token
        resp = _delete(client, "/api/models/99999", token)
        assert resp.status_code == 404

    def test_delete_nonexistent_schedule(self, client, teacher_token):
        """Deleting a non-existent schedule entry returns 404."""
        token, _ = teacher_token
        resp = _delete(client, "/api/schedule/99999", token)
        assert resp.status_code == 404

    def test_start_nonexistent_experiment(self, client, student_token):
        """Starting a non-existent experiment returns 404."""
        token, _ = student_token
        resp = _post_json(client, "/api/simulation/experiments/99999/start", {
            "mode": "practice",
        }, token=token)
        assert resp.status_code == 404

    def test_reply_nonexistent_doubt(self, client, teacher_token):
        """Replying to a non-existent doubt returns 404."""
        token, _ = teacher_token
        resp = _put_json(client, "/api/doubts/99999/reply", {
            "tutor_reply": "This doubt does not exist.",
        }, token=token)
        assert resp.status_code == 404

    def test_delete_nonexistent_chemical(self, client, teacher_token):
        """Deleting a non-existent chemical returns 404."""
        token, _ = teacher_token
        resp = _delete(client, "/api/simulation/chemicals/99999", token)
        assert resp.status_code == 404

    def test_delete_nonexistent_reaction(self, client, teacher_token):
        """Deleting a non-existent reaction returns 404."""
        token, _ = teacher_token
        resp = _delete(client, "/api/simulation/reactions/99999", token)
        assert resp.status_code == 404
