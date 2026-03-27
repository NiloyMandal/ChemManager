"""Tests for the /api/attendance/* endpoints."""

import json
import pytest
from datetime import datetime, timedelta, timezone


def _post_json(client, url, data, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(url, data=json.dumps(data), headers=headers)


def _get(client, url, token):
    return client.get(url, headers={"Authorization": f"Bearer {token}"})


def _put(client, url, token):
    return client.put(url, headers={"Authorization": f"Bearer {token}"})


# ── Create Session Tests ────────────────────────────────────────────

class TestCreateSession:

    def test_create_session_as_teacher(self, client, teacher_token, sample_class):
        """Teacher can create an attendance session — 201 with otp."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/attendance/session", {
            "class_id": sample_class
        }, token=token)
        assert resp.status_code == 201
        body = resp.get_json()
        assert "session_id" in body
        assert "otp" in body

    def test_create_session_as_student_forbidden(self, client, student_token, sample_class):
        """Students cannot create attendance sessions — 403."""
        token, _ = student_token
        resp = _post_json(client, "/api/attendance/session", {
            "class_id": sample_class
        }, token=token)
        assert resp.status_code == 403


# ── Mark Attendance Tests ───────────────────────────────────────────

class TestMarkAttendance:

    def _create_session(self, client, teacher_token, class_id):
        """Helper: teacher creates a session and returns the response body."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/attendance/session", {
            "class_id": class_id
        }, token=token)
        return resp.get_json()

    def test_mark_attendance_success(self, client, teacher_token, student_token, sample_class):
        """Student marks attendance with a valid OTP — 200."""
        session_data = self._create_session(client, teacher_token, sample_class)
        s_token, _ = student_token
        resp = _post_json(client, "/api/attendance/mark", {
            "otp": session_data["otp"],
            "class_id": sample_class
        }, token=s_token)
        assert resp.status_code == 200

    def test_mark_attendance_duplicate(self, client, teacher_token, student_token, sample_class):
        """Marking twice for the same session returns 409."""
        session_data = self._create_session(client, teacher_token, sample_class)
        s_token, _ = student_token

        # First mark succeeds
        _post_json(client, "/api/attendance/mark", {
            "otp": session_data["otp"],
            "class_id": sample_class
        }, token=s_token)

        # Second mark should conflict
        resp = _post_json(client, "/api/attendance/mark", {
            "otp": session_data["otp"],
            "class_id": sample_class
        }, token=s_token)
        assert resp.status_code == 409

    def test_mark_attendance_invalid_token(self, client, student_token, sample_class):
        """Random OTP returns 404."""
        s_token, _ = student_token
        resp = _post_json(client, "/api/attendance/mark", {
            "otp": 999999,
            "class_id": sample_class
        }, token=s_token)
        assert resp.status_code == 404

    def test_mark_attendance_expired_session(self, app, client, teacher_token, student_token, sample_class):
        """Expired session returns 400."""
        session_data = self._create_session(client, teacher_token, sample_class)

        # Manually expire the session in the DB
        from models import AttendanceSession
        from extensions import db as _db2
        with app.app_context():
            sess = _db2.session.get(AttendanceSession, session_data["session_id"])
            sess.expiry_time = datetime.now(timezone.utc) - timedelta(minutes=1)
            _db2.session.commit()

        s_token, _ = student_token
        resp = _post_json(client, "/api/attendance/mark", {
            "otp": session_data["otp"],
            "class_id": sample_class
        }, token=s_token)
        assert resp.status_code == 400


# ── Close Session Tests ─────────────────────────────────────────────

class TestCloseSession:

    def test_close_session(self, client, teacher_token, sample_class):
        """Teacher can close an active session — 200."""
        token, _ = teacher_token
        create_resp = _post_json(client, "/api/attendance/session", {
            "class_id": sample_class
        }, token=token)
        sid = create_resp.get_json()["session_id"]

        resp = _put(client, f"/api/attendance/session/{sid}/close", token)
        assert resp.status_code == 200

    def test_close_nonexistent_session(self, client, teacher_token):
        """Closing a session that doesn't exist returns 404."""
        token, _ = teacher_token
        resp = _put(client, "/api/attendance/session/999999/close", token)
        assert resp.status_code == 404


# ── View Attendance & Stats Tests ───────────────────────────────────

class TestViewAttendance:

    def test_view_attendance(self, client, teacher_token, student_token, sample_class):
        """Teacher can view attendance records for a session."""
        t_token, _ = teacher_token
        s_token, _ = student_token

        # Create session
        create_resp = _post_json(client, "/api/attendance/session", {
            "class_id": sample_class
        }, token=t_token)
        body = create_resp.get_json()
        sid = body["session_id"]
        otp = body["otp"]

        # Student marks attendance
        _post_json(client, "/api/attendance/mark", {"otp": otp, "class_id": sample_class}, token=s_token)

        # Teacher views
        resp = _get(client, f"/api/attendance/session/{sid}", t_token)
        assert resp.status_code == 200
        data = resp.get_json()
        assert "attendance" in data
        assert len(data["attendance"]) == 1
        assert data["attendance"][0]["status"] == "present"

    def test_attendance_stats(self, client, teacher_token):
        """Teacher can get attendance statistics."""
        token, _ = teacher_token
        resp = _get(client, "/api/attendance/stats", token)
        assert resp.status_code == 200
        data = resp.get_json()
        assert "average_attendance_percent" in data
        assert "total_sessions" in data


# ── Calendar View Tests ────────────────────────────────────────────

class TestTeacherCalendar:

    def _create_and_mark(self, client, teacher_token, student_token, class_id):
        """Helper: create session and mark student present, return session date."""
        t_token, _ = teacher_token
        s_token, _ = student_token
        resp = _post_json(client, "/api/attendance/session", {"class_id": class_id}, token=t_token)
        body = resp.get_json()
        _post_json(client, "/api/attendance/mark", {"otp": body["otp"], "class_id": class_id}, token=s_token)
        return body

    def test_teacher_calendar_success(self, client, teacher_token, student_token, sample_class):
        """Teacher can view monthly calendar with session data."""
        self._create_and_mark(client, teacher_token, student_token, sample_class)
        t_token, _ = teacher_token
        now = datetime.now(timezone.utc)
        resp = _get(client, f"/api/attendance/calendar?class_id={sample_class}&month={now.month}&year={now.year}", t_token)
        assert resp.status_code == 200
        data = resp.get_json()
        assert data["class_id"] == sample_class
        assert data["month"] == now.month
        assert data["year"] == now.year
        assert "days" in data
        # Should have one day with has_session=True
        session_days = [d for d in data["days"] if d.get("has_session")]
        assert len(session_days) >= 1
        assert session_days[0]["present_count"] == 1

    def test_teacher_calendar_empty_month(self, client, teacher_token, sample_class):
        """Calendar for a month with no sessions returns all no-session days."""
        t_token, _ = teacher_token
        resp = _get(client, f"/api/attendance/calendar?class_id={sample_class}&month=1&year=2000", t_token)
        assert resp.status_code == 200
        data = resp.get_json()
        assert all(not d.get("has_session") for d in data["days"])

    def test_teacher_calendar_invalid_month(self, client, teacher_token, sample_class):
        """Invalid month returns 400."""
        t_token, _ = teacher_token
        resp = _get(client, f"/api/attendance/calendar?class_id={sample_class}&month=13&year=2026", t_token)
        assert resp.status_code == 400

    def test_teacher_calendar_missing_params(self, client, teacher_token):
        """Missing required params returns 400."""
        t_token, _ = teacher_token
        resp = _get(client, "/api/attendance/calendar?month=3&year=2026", t_token)
        assert resp.status_code == 400

    def test_teacher_calendar_student_forbidden(self, client, student_token, sample_class):
        """Student cannot access teacher calendar."""
        s_token, _ = student_token
        resp = _get(client, f"/api/attendance/calendar?class_id={sample_class}&month=3&year=2026", s_token)
        assert resp.status_code == 403

    def test_teacher_calendar_nonexistent_class(self, client, teacher_token):
        """Calendar for nonexistent class returns 404."""
        t_token, _ = teacher_token
        resp = _get(client, "/api/attendance/calendar?class_id=999999&month=3&year=2026", t_token)
        assert resp.status_code == 404


class TestStudentCalendar:

    def _create_and_mark(self, client, teacher_token, student_token, class_id):
        t_token, _ = teacher_token
        s_token, _ = student_token
        resp = _post_json(client, "/api/attendance/session", {"class_id": class_id}, token=t_token)
        body = resp.get_json()
        _post_json(client, "/api/attendance/mark", {"otp": body["otp"], "class_id": class_id}, token=s_token)
        return body

    def test_student_calendar_success(self, client, teacher_token, student_token, sample_class):
        """Student can view own monthly calendar."""
        self._create_and_mark(client, teacher_token, student_token, sample_class)
        s_token, _ = student_token
        now = datetime.now(timezone.utc)
        resp = _get(client, f"/api/attendance/my-calendar?month={now.month}&year={now.year}", s_token)
        assert resp.status_code == 200
        data = resp.get_json()
        assert data["month"] == now.month
        assert data["year"] == now.year
        assert "days" in data
        assert "summary" in data
        assert data["summary"]["present"] == 1
        assert data["summary"]["percentage"] == 100

    def test_student_calendar_with_class_filter(self, client, teacher_token, student_token, sample_class):
        """Student can filter calendar by class_id."""
        self._create_and_mark(client, teacher_token, student_token, sample_class)
        s_token, _ = student_token
        now = datetime.now(timezone.utc)
        resp = _get(client, f"/api/attendance/my-calendar?class_id={sample_class}&month={now.month}&year={now.year}", s_token)
        assert resp.status_code == 200
        data = resp.get_json()
        assert data["class_id"] == sample_class

    def test_student_calendar_absent_status(self, client, teacher_token, student_token, sample_class):
        """Session exists but student didn't mark → absent."""
        t_token, _ = teacher_token
        _post_json(client, "/api/attendance/session", {"class_id": sample_class}, token=t_token)
        s_token, _ = student_token
        now = datetime.now(timezone.utc)
        resp = _get(client, f"/api/attendance/my-calendar?month={now.month}&year={now.year}", s_token)
        assert resp.status_code == 200
        data = resp.get_json()
        assert data["summary"]["absent"] == 1
        assert data["summary"]["present"] == 0

    def test_student_calendar_empty_month(self, client, student_token):
        """Month with no sessions returns all no_session days."""
        s_token, _ = student_token
        resp = _get(client, "/api/attendance/my-calendar?month=1&year=2000", s_token)
        assert resp.status_code == 200
        data = resp.get_json()
        assert all(d["status"] == "no_session" for d in data["days"])
        assert data["summary"]["total_sessions"] == 0

    def test_student_calendar_teacher_forbidden(self, client, teacher_token):
        """Teacher cannot access student calendar."""
        t_token, _ = teacher_token
        resp = _get(client, "/api/attendance/my-calendar?month=3&year=2026", t_token)
        assert resp.status_code == 403

    def test_student_calendar_invalid_month(self, client, student_token):
        """Invalid month returns 400."""
        s_token, _ = student_token
        resp = _get(client, "/api/attendance/my-calendar?month=0&year=2026", s_token)
        assert resp.status_code == 400

    def test_student_calendar_wrong_class_forbidden(self, app, client, student_token):
        """Student cannot access calendar for a class they are not enrolled in — 403."""
        from extensions import db as _db
        from models import CoachingClass

        with app.app_context():
            other_class = CoachingClass(class_name="Other Class")
            _db.session.add(other_class)
            _db.session.commit()
            other_class_id = other_class.id

        s_token, _ = student_token
        resp = _get(
            client,
            f"/api/attendance/my-calendar?class_id={other_class_id}&month=3&year=2026",
            s_token,
        )
        assert resp.status_code == 403
        data = resp.get_json()
        assert "Access denied" in data["message"]


# ── Brute-Force Protection Tests ────────────────────────────────────

class TestBruteForceProtection:

    def _create_session(self, client, teacher_token, class_id):
        token, _ = teacher_token
        resp = _post_json(client, "/api/attendance/session", {
            "class_id": class_id
        }, token=token)
        return resp.get_json()

    def test_brute_force_lockout(self, client, teacher_token, student_token, sample_class):
        """After 5 wrong OTP guesses, further attempts return 429."""
        self._create_session(client, teacher_token, sample_class)
        s_token, _ = student_token

        # Submit 5 wrong OTPs
        for _ in range(5):
            resp = _post_json(client, "/api/attendance/mark", {
                "otp": 111111,
                "class_id": sample_class
            }, token=s_token)
            assert resp.status_code == 404

        # 6th attempt should be rejected with 429
        resp = _post_json(client, "/api/attendance/mark", {
            "otp": 111111,
            "class_id": sample_class
        }, token=s_token)
        assert resp.status_code == 429

    def test_correct_otp_after_few_failures(self, client, teacher_token, student_token, sample_class):
        """Correct OTP succeeds when failed_attempts < 5."""
        session_data = self._create_session(client, teacher_token, sample_class)
        s_token, _ = student_token

        # Submit 3 wrong OTPs (under threshold)
        for _ in range(3):
            _post_json(client, "/api/attendance/mark", {
                "otp": 111111,
                "class_id": sample_class
            }, token=s_token)

        # Correct OTP should still work
        resp = _post_json(client, "/api/attendance/mark", {
            "otp": session_data["otp"],
            "class_id": sample_class
        }, token=s_token)
        assert resp.status_code == 200


# ── Active Session Scoping Tests ────────────────────────────────────

class TestActiveSessionScoping:

    def test_active_session_scoped_by_class(self, app, client, teacher_token, sample_class):
        """class_id param filters active session to the correct class."""
        from models import CoachingClass
        from extensions import db as _db2

        token, _ = teacher_token

        # Create a second class
        with app.app_context():
            other_class = CoachingClass(class_name="Physics Batch")
            _db2.session.add(other_class)
            _db2.session.commit()
            other_class_id = other_class.id

        # Create sessions for both classes
        _post_json(client, "/api/attendance/session", {
            "class_id": sample_class
        }, token=token)
        resp2 = _post_json(client, "/api/attendance/session", {
            "class_id": other_class_id
        }, token=token)
        other_session_data = resp2.get_json()

        # Query with class_id for the second class
        resp = _get(client, f"/api/attendance/active-session?class_id={other_class_id}", token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert body["active_session"] is not None
        assert body["active_session"]["class_id"] == other_class_id

        # Query with class_id for first class
        resp = _get(client, f"/api/attendance/active-session?class_id={sample_class}", token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert body["active_session"] is not None
        assert body["active_session"]["class_id"] == sample_class

    def test_active_session_no_class_id_returns_latest(self, app, client, teacher_token, sample_class):
        """Without class_id, returns the most recent active session."""
        token, _ = teacher_token

        _post_json(client, "/api/attendance/session", {
            "class_id": sample_class
        }, token=token)

        resp = _get(client, "/api/attendance/active-session", token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert body["active_session"] is not None
