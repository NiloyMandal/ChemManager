"""Integration tests for the student dashboard schedule data pipeline.

Verifies that all four API endpoints used by the UpcomingEvents component
return correct data for students:
  - /api/schedule         (weekly schedule entries)
  - /api/coaching/all     (coaching sessions)
  - /api/meetings/my      (student meetings)
  - /api/assignments/level/<level>  (assignments with deadlines)
"""

import json
import pytest
from datetime import datetime, timedelta, timezone


# ── Helpers ─────────────────────────────────────────────────────────

def _post_json(client, url, data, token):
    return client.post(
        url,
        data=json.dumps(data),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {token}",
        },
    )


def _get(client, url, token):
    return client.get(url, headers={"Authorization": f"Bearer {token}"})


def _future_iso(hours=2):
    return (datetime.now(timezone.utc) + timedelta(hours=hours)).isoformat()


# ── Weekly Schedule Visibility ──────────────────────────────────────

class TestStudentSeesWeeklySchedule:

    def test_student_with_class_sees_batch_and_global(
        self, app, client, teacher_token, student_token, sample_class
    ):
        """Student assigned to a class sees entries for their batch + 'All Batches'."""
        t_tok, _ = teacher_token
        s_tok, _ = student_token

        # Get the batch name (class_name of sample_class)
        from models import CoachingClass
        from extensions import db

        with app.app_context():
            cc = db.session.get(CoachingClass, sample_class)
            batch_name = cc.class_name  # "JEE Advanced Batch 1"

        # Teacher creates entries in different batches
        _post_json(client, "/api/schedule", {
            "day": "Monday", "time_start": "09:00", "subject": "Chemistry",
            "batch": batch_name,
        }, t_tok)
        _post_json(client, "/api/schedule", {
            "day": "Tuesday", "time_start": "10:00", "subject": "Physics",
            "batch": "All Batches",
        }, t_tok)
        _post_json(client, "/api/schedule", {
            "day": "Wednesday", "time_start": "11:00", "subject": "Math",
            "batch": "Other Batch",
        }, t_tok)

        # Student should see their batch + All Batches, NOT "Other Batch"
        resp = _get(client, "/api/schedule", s_tok)
        assert resp.status_code == 200
        subjects = {e["subject"] for e in resp.get_json()}
        assert "Chemistry" in subjects
        assert "Physics" in subjects
        assert "Math" not in subjects

    def test_student_without_class_sees_global_only(self, app, client, teacher_token):
        """Student with no class_id sees only 'All Batches' entries."""
        from backend.tests.conftest import _make_user

        t_tok, _ = teacher_token
        s_tok, _ = _make_user(
            app, name="Unassigned Student", email="unassigned@study.com",
            password="pass123", role_name="student", class_id=None,
        )

        _post_json(client, "/api/schedule", {
            "day": "Monday", "time_start": "09:00", "subject": "Chemistry",
            "batch": "All Batches",
        }, t_tok)
        _post_json(client, "/api/schedule", {
            "day": "Monday", "time_start": "10:00", "subject": "Physics",
            "batch": "JEE Advanced Batch 1",
        }, t_tok)

        resp = _get(client, "/api/schedule", s_tok)
        assert resp.status_code == 200
        subjects = {e["subject"] for e in resp.get_json()}
        assert "Chemistry" in subjects
        assert "Physics" not in subjects

    def test_schedule_entry_has_required_fields(self, client, teacher_token, student_token):
        """Schedule entries include all fields needed by the frontend component."""
        t_tok, _ = teacher_token
        s_tok, _ = student_token

        _post_json(client, "/api/schedule", {
            "day": "Friday", "time_start": "14:00", "time_end": "15:00",
            "subject": "Organic Chemistry", "batch": "All Batches",
            "teacher": "Dr. Smith", "room": "Lab-2",
        }, t_tok)

        resp = _get(client, "/api/schedule", s_tok)
        assert resp.status_code == 200
        entry = resp.get_json()[0]
        assert entry["day"] == "Friday"
        assert entry["time_start"] == "14:00"
        assert entry["subject"] == "Organic Chemistry"
        assert "id" in entry


# ── Coaching Sessions ───────────────────────────────────────────────

class TestStudentSeesCoachingSessions:

    def test_student_sees_own_class_session(
        self, client, teacher_token, student_token
    ):
        """Student sees coaching sessions for their class."""
        t_tok, _ = teacher_token
        s_tok, _ = student_token

        # Create a coaching session (the sample_class already exists via fixture)
        resp = _get(client, "/api/coaching/all", s_tok)
        assert resp.status_code == 200
        body = resp.get_json()
        assert "sessions" in body
        # The student is assigned to sample_class so should see it
        assert len(body["sessions"]) >= 1

    def test_student_without_class_sees_nothing(self, app, client):
        """Student with no class_id sees empty coaching sessions list."""
        from backend.tests.conftest import _make_user

        s_tok, _ = _make_user(
            app, name="No Class Student", email="noclass@study.com",
            password="pass123", role_name="student", class_id=None,
        )

        resp = _get(client, "/api/coaching/all", s_tok)
        assert resp.status_code == 200
        assert resp.get_json()["sessions"] == []


# ── Meetings ────────────────────────────────────────────────────────

class TestStudentSeesMeetings:

    def test_student_sees_booked_meeting(self, client, teacher_token, student_token):
        """Student can see meetings they're part of via /api/meetings/my."""
        t_tok, _ = teacher_token
        _, s_id = student_token
        s_tok = student_token[0]

        # Teacher creates a meeting with the student
        _post_json(client, "/api/meetings", {
            "meeting_name": "Dashboard Test Meeting",
            "scheduled_at": _future_iso(24),
            "participant_id": s_id,
            "duration_minutes": 30,
        }, t_tok)

        resp = _get(client, "/api/meetings/my", s_tok)
        assert resp.status_code == 200
        meetings = resp.get_json()["meetings"]
        names = [m["meeting_name"] for m in meetings]
        assert "Dashboard Test Meeting" in names

    def test_student_without_meetings_sees_empty(self, app, client):
        """Student with no meetings gets empty list."""
        from backend.tests.conftest import _make_user

        s_tok, _ = _make_user(
            app, name="Lonely Student", email="lonely@study.com",
            password="pass123", role_name="student",
        )

        resp = _get(client, "/api/meetings/my", s_tok)
        assert resp.status_code == 200
        assert resp.get_json()["meetings"] == []

    def test_cancelled_meeting_still_in_list(self, client, teacher_token, student_token):
        """Cancelled meetings are returned (frontend filters them)."""
        t_tok, _ = teacher_token
        s_tok, s_id = student_token

        _post_json(client, "/api/meetings", {
            "meeting_name": "To Cancel",
            "scheduled_at": _future_iso(48),
            "participant_id": s_id,
            "duration_minutes": 15,
        }, t_tok)

        # Get the meeting id from /my list
        my_resp = _get(client, "/api/meetings/my", s_tok)
        mid = next(
            m["id"] for m in my_resp.get_json()["meetings"]
            if m["meeting_name"] == "To Cancel"
        )

        # Cancel it
        client.put(
            f"/api/meetings/{mid}/cancel",
            headers={"Authorization": f"Bearer {t_tok}"},
        )

        resp = _get(client, "/api/meetings/my", s_tok)
        meetings = resp.get_json()["meetings"]
        cancelled = [m for m in meetings if m["meeting_name"] == "To Cancel"]
        assert len(cancelled) == 1
        assert cancelled[0]["status"] == "cancelled"


# ── Assignments with Deadlines ──────────────────────────────────────

class TestStudentSeesAssignments:

    def test_student_sees_class_assignments(
        self, client, teacher_token, student_token, sample_class
    ):
        """Student sees assignments for their class at the correct level."""
        t_tok, _ = teacher_token
        s_tok, _ = student_token

        _post_json(client, "/api/assignments", {
            "title": "Dashboard Level 1 Quiz",
            "level": 1,
            "class_id": sample_class,
            "deadline": _future_iso(72),
        }, t_tok)

        resp = _get(client, "/api/assignments/level/1", s_tok)
        assert resp.status_code == 200
        titles = [a["title"] for a in resp.get_json()]
        assert "Dashboard Level 1 Quiz" in titles

    def test_assignment_deadline_field_present(
        self, client, teacher_token, student_token, sample_class
    ):
        """Assignment response includes deadline for frontend filtering."""
        t_tok, _ = teacher_token
        s_tok, _ = student_token

        future = _future_iso(96)
        _post_json(client, "/api/assignments", {
            "title": "Deadline Test",
            "level": 2,
            "class_id": sample_class,
            "deadline": future,
        }, t_tok)

        resp = _get(client, "/api/assignments/level/2", s_tok)
        assignments = resp.get_json()
        a = next(x for x in assignments if x["title"] == "Deadline Test")
        assert a["deadline"] is not None

    def test_assignment_without_deadline(
        self, client, teacher_token, student_token, sample_class
    ):
        """Assignments without deadline still appear (frontend filters them)."""
        t_tok, _ = teacher_token
        s_tok, _ = student_token

        _post_json(client, "/api/assignments", {
            "title": "No Deadline Quiz",
            "level": 3,
            "class_id": sample_class,
        }, t_tok)

        resp = _get(client, "/api/assignments/level/3", s_tok)
        titles = [a["title"] for a in resp.get_json()]
        assert "No Deadline Quiz" in titles


# ── Combined: All Data Sources Together ─────────────────────────────

class TestCombinedDashboardData:

    def test_student_can_fetch_all_sources(
        self, client, teacher_token, student_token, sample_class
    ):
        """Student can successfully fetch schedule + coaching + meeting + assignment."""
        t_tok, _ = teacher_token
        s_tok, s_id = student_token

        # 1) Create a schedule entry
        sched_resp = _post_json(client, "/api/schedule", {
            "day": "Thursday", "time_start": "16:00",
            "subject": "Revision", "batch": "All Batches",
        }, t_tok)
        assert sched_resp.status_code == 201

        # 2) Coaching session already exists (sample_class)

        # 3) Create a meeting
        meet_resp = _post_json(client, "/api/meetings", {
            "meeting_name": "Combined Test Meeting",
            "scheduled_at": _future_iso(24),
            "participant_id": s_id,
        }, t_tok)
        assert meet_resp.status_code == 201

        # 4) Create an assignment with deadline
        assign_resp = _post_json(client, "/api/assignments", {
            "title": "Combined Test Assignment",
            "level": 1,
            "class_id": sample_class,
            "deadline": _future_iso(48),
        }, t_tok)
        assert assign_resp.status_code == 201

        # Now fetch all four endpoints as student
        r_schedule = _get(client, "/api/schedule", s_tok)
        r_coaching = _get(client, "/api/coaching/all", s_tok)
        r_meetings = _get(client, "/api/meetings/my", s_tok)
        r_assign = _get(client, "/api/assignments/level/1", s_tok)

        assert r_schedule.status_code == 200
        assert r_coaching.status_code == 200
        assert r_meetings.status_code == 200
        assert r_assign.status_code == 200

        # Verify each has data
        assert len(r_schedule.get_json()) >= 1
        assert len(r_coaching.get_json()["sessions"]) >= 1
        assert len(r_meetings.get_json()["meetings"]) >= 1
        assert len(r_assign.get_json()) >= 1
