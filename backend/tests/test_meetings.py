"""Tests for the /api/meetings/* endpoints."""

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


def _put_json(client, url, data, token):
    headers = {"Content-Type": "application/json", "Authorization": f"Bearer {token}"}
    return client.put(url, data=json.dumps(data), headers=headers)


def _put(client, url, token):
    return client.put(url, headers={"Authorization": f"Bearer {token}"})


def _future_iso(hours=2):
    """Return an ISO datetime string in the future."""
    return (datetime.now(timezone.utc) + timedelta(hours=hours)).isoformat()


# ── Create Availability Tests ───────────────────────────────────────

class TestCreateAvailability:

    def test_teacher_creates_slot(self, client, teacher_token):
        """Teacher can create an availability slot — 201."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/meetings/availability", {
            "available_from": _future_iso(1),
            "available_to": _future_iso(2),
        }, token=token)
        assert resp.status_code == 201

    def test_student_cannot_create_slot(self, client, student_token):
        """Student cannot create availability — 403."""
        token, _ = student_token
        resp = _post_json(client, "/api/meetings/availability", {
            "available_from": _future_iso(1),
            "available_to": _future_iso(2),
        }, token=token)
        assert resp.status_code == 403


# ── List Availability Tests ─────────────────────────────────────────

class TestListAvailability:

    def test_list_unbooked_slots(self, client, teacher_token, student_token):
        """Both roles can list unbooked slots — 200."""
        t_token, _ = teacher_token
        s_token, _ = student_token

        _post_json(client, "/api/meetings/availability", {
            "available_from": _future_iso(1),
            "available_to": _future_iso(2),
        }, token=t_token)

        resp = _get(client, "/api/meetings/availability/list", s_token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert "available_slots" in body
        assert len(body["available_slots"]) >= 1


# ── Book Meeting Tests ──────────────────────────────────────────────

class TestBookMeeting:

    def test_book_meeting_from_slot(self, client, teacher_token, student_token):
        """User can book a meeting from an available slot — 201."""
        t_token, _ = teacher_token
        s_token, _ = student_token

        _post_json(client, "/api/meetings/availability", {
            "available_from": _future_iso(3),
            "available_to": _future_iso(4),
        }, token=t_token)

        resp = _get(client, "/api/meetings/availability/list", s_token)
        slot_id = resp.get_json()["available_slots"][0]["id"]

        resp = _post_json(client, "/api/meetings/book", {
            "slot_id": slot_id,
            "meeting_name": "Doubt Session",
        }, token=s_token)
        assert resp.status_code == 201

    def test_book_already_booked_slot(self, client, teacher_token, student_token):
        """Booking an already-booked slot — 400."""
        t_token, _ = teacher_token
        s_token, _ = student_token

        _post_json(client, "/api/meetings/availability", {
            "available_from": _future_iso(5),
            "available_to": _future_iso(6),
        }, token=t_token)

        resp = _get(client, "/api/meetings/availability/list", s_token)
        slot_id = resp.get_json()["available_slots"][0]["id"]

        _post_json(client, "/api/meetings/book", {
            "slot_id": slot_id,
            "meeting_name": "First booking",
        }, token=s_token)

        resp = _post_json(client, "/api/meetings/book", {
            "slot_id": slot_id,
            "meeting_name": "Second booking",
        }, token=s_token)
        assert resp.status_code == 400


# ── Create Meeting Direct Tests ─────────────────────────────────────

class TestCreateMeetingDirect:

    def test_teacher_creates_direct_meeting(self, client, teacher_token, student_token):
        """Teacher can create a meeting directly — 201."""
        t_token, _ = teacher_token
        _, student_id = student_token

        resp = _post_json(client, "/api/meetings", {
            "meeting_name": "Progress Review",
            "scheduled_at": _future_iso(2),
            "participant_id": student_id,
            "duration_minutes": 30,
        }, token=t_token)
        assert resp.status_code == 201

    def test_student_cannot_create_direct(self, client, student_token, teacher_token):
        """Student cannot create meeting directly — 403."""
        s_token, _ = student_token
        _, teacher_id = teacher_token

        resp = _post_json(client, "/api/meetings", {
            "meeting_name": "Student meeting",
            "scheduled_at": _future_iso(2),
            "participant_id": teacher_id,
        }, token=s_token)
        assert resp.status_code == 403


# ── My Meetings Tests ──────────────────────────────────────────────

class TestMyMeetings:

    def test_user_sees_own_meetings(self, client, teacher_token, student_token):
        """User sees meetings they are part of — 200."""
        t_token, _ = teacher_token
        _, student_id = student_token

        _post_json(client, "/api/meetings", {
            "meeting_name": "Review",
            "scheduled_at": _future_iso(2),
            "participant_id": student_id,
        }, token=t_token)

        resp = _get(client, "/api/meetings/my", t_token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert "meetings" in body
        assert len(body["meetings"]) >= 1


# ── Cancel Meeting Tests ────────────────────────────────────────────

class TestCancelMeeting:

    def _create_meeting(self, client, t_token, student_id):
        resp = _post_json(client, "/api/meetings", {
            "meeting_name": "To Cancel",
            "scheduled_at": _future_iso(2),
            "participant_id": student_id,
        }, token=t_token)
        # Get meeting ID from my-meetings
        resp = _get(client, "/api/meetings/my", t_token)
        meetings = resp.get_json()["meetings"]
        return meetings[0]["id"]

    def test_cancel_meeting(self, client, teacher_token, student_token):
        """Organizer can cancel a meeting — 200."""
        t_token, _ = teacher_token
        _, student_id = student_token
        meeting_id = self._create_meeting(client, t_token, student_id)

        resp = _put(client, f"/api/meetings/{meeting_id}/cancel", t_token)
        assert resp.status_code == 200

    def test_cancel_nonexistent(self, client, teacher_token):
        """Cancelling nonexistent meeting — 404."""
        token, _ = teacher_token
        resp = _put(client, "/api/meetings/999999/cancel", token)
        assert resp.status_code == 404


# ── Complete Meeting Tests ──────────────────────────────────────────

class TestCompleteMeeting:

    def test_teacher_completes_meeting(self, client, teacher_token, student_token):
        """Teacher can mark meeting as complete — 200."""
        t_token, _ = teacher_token
        _, student_id = student_token

        _post_json(client, "/api/meetings", {
            "meeting_name": "Complete Me",
            "scheduled_at": _future_iso(2),
            "participant_id": student_id,
        }, token=t_token)

        resp = _get(client, "/api/meetings/my", t_token)
        meeting_id = resp.get_json()["meetings"][0]["id"]

        resp = _put(client, f"/api/meetings/{meeting_id}/complete", t_token)
        assert resp.status_code == 200

    def test_student_cannot_complete(self, client, teacher_token, student_token):
        """Student cannot mark meeting as complete — 403."""
        t_token, _ = teacher_token
        s_token, student_id = student_token

        _post_json(client, "/api/meetings", {
            "meeting_name": "Not yours to complete",
            "scheduled_at": _future_iso(2),
            "participant_id": student_id,
        }, token=t_token)

        resp = _get(client, "/api/meetings/my", t_token)
        meeting_id = resp.get_json()["meetings"][0]["id"]

        resp = _put(client, f"/api/meetings/{meeting_id}/complete", s_token)
        assert resp.status_code == 403


# ── Reschedule Meeting Tests ────────────────────────────────────────

class TestRescheduleMeeting:

    def test_teacher_reschedules(self, client, teacher_token, student_token):
        """Teacher can reschedule a meeting — 200."""
        t_token, _ = teacher_token
        _, student_id = student_token

        _post_json(client, "/api/meetings", {
            "meeting_name": "Reschedule Me",
            "scheduled_at": _future_iso(2),
            "participant_id": student_id,
        }, token=t_token)

        resp = _get(client, "/api/meetings/my", t_token)
        meeting_id = resp.get_json()["meetings"][0]["id"]

        new_time = _future_iso(5)
        resp = _put_json(client, f"/api/meetings/{meeting_id}/reschedule", {
            "scheduled_at": new_time,
        }, t_token)
        assert resp.status_code == 200

    def test_student_cannot_reschedule(self, client, teacher_token, student_token):
        """Student cannot reschedule a meeting — 403."""
        t_token, _ = teacher_token
        s_token, student_id = student_token

        _post_json(client, "/api/meetings", {
            "meeting_name": "No Reschedule",
            "scheduled_at": _future_iso(2),
            "participant_id": student_id,
        }, token=t_token)

        resp = _get(client, "/api/meetings/my", t_token)
        meeting_id = resp.get_json()["meetings"][0]["id"]

        resp = _put_json(client, f"/api/meetings/{meeting_id}/reschedule", {
            "scheduled_at": _future_iso(5),
        }, s_token)
        assert resp.status_code == 403


# ── Meeting Notes Tests ─────────────────────────────────────────────

class TestMeetingNotes:

    def test_add_notes(self, client, teacher_token, student_token):
        """Meeting participant can add notes — 200."""
        t_token, _ = teacher_token
        _, student_id = student_token

        _post_json(client, "/api/meetings", {
            "meeting_name": "Notes Meeting",
            "scheduled_at": _future_iso(2),
            "participant_id": student_id,
        }, token=t_token)

        resp = _get(client, "/api/meetings/my", t_token)
        meeting_id = resp.get_json()["meetings"][0]["id"]

        resp = _put_json(client, f"/api/meetings/{meeting_id}/notes", {
            "notes": "Discussed progress.",
        }, t_token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert body["notes"] == "Discussed progress."

    def test_nonparticipant_cannot_add_notes(self, client, teacher_token, student_token, app):
        """Non-participant cannot add notes — 403."""
        import uuid
        from backend.tests.conftest import _make_user

        t_token, _ = teacher_token
        _, student_id = student_token

        _post_json(client, "/api/meetings", {
            "meeting_name": "Private Meeting",
            "scheduled_at": _future_iso(2),
            "participant_id": student_id,
        }, token=t_token)

        resp = _get(client, "/api/meetings/my", t_token)
        meeting_id = resp.get_json()["meetings"][0]["id"]

        # Create another user not in this meeting
        tag = uuid.uuid4().hex[:8]
        other_token, _ = _make_user(
            app,
            name="Other User",
            email=f"other-{tag}@study.com",
            password="OtherPass123",
            role_name="student",
        )

        resp = _put_json(client, f"/api/meetings/{meeting_id}/notes", {
            "notes": "I'm not part of this.",
        }, other_token)
        assert resp.status_code == 403
