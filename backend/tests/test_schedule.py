"""Tests for the /api/schedule endpoints."""

import json
import pytest


def _post_json(client, url, data, token):
    headers = {"Content-Type": "application/json", "Authorization": f"Bearer {token}"}
    return client.post(url, data=json.dumps(data), headers=headers)


def _put_json(client, url, data, token):
    headers = {"Content-Type": "application/json", "Authorization": f"Bearer {token}"}
    return client.put(url, data=json.dumps(data), headers=headers)


def _get(client, url, token):
    return client.get(url, headers={"Authorization": f"Bearer {token}"})


def _delete(client, url, token):
    return client.delete(url, headers={"Authorization": f"Bearer {token}"})


ENTRY = {
    "day": "Monday",
    "time_start": "09:00",
    "time_end": "10:00",
    "subject": "Chemistry",
    "batch": "All Batches",
    "teacher": "Prof. Gupta",
    "room": "Lab-1",
}


# ── Create Schedule Entry ───────────────────────────────────────────

class TestCreateScheduleEntry:

    def test_teacher_creates_entry(self, client, teacher_token):
        """Teacher can create a schedule entry — 201."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/schedule", ENTRY, token)
        assert resp.status_code == 201
        body = resp.get_json()
        assert body["subject"] == "Chemistry"
        assert body["day"] == "Monday"

    def test_student_forbidden(self, client, student_token):
        """Student cannot create a schedule entry — 403."""
        token, _ = student_token
        resp = _post_json(client, "/api/schedule", ENTRY, token)
        assert resp.status_code == 403

    def test_invalid_day_rejected(self, client, teacher_token):
        """Invalid day name is rejected — 400."""
        token, _ = teacher_token
        bad = {**ENTRY, "day": "Funday"}
        resp = _post_json(client, "/api/schedule", bad, token)
        assert resp.status_code == 400


# ── List Schedule ───────────────────────────────────────────────────

class TestListSchedule:

    def test_teacher_sees_all(self, client, teacher_token):
        """Teacher sees all schedule entries — 200."""
        token, _ = teacher_token
        _post_json(client, "/api/schedule", ENTRY, token)
        _post_json(client, "/api/schedule", {**ENTRY, "day": "Tuesday", "batch": "Batch-X"}, token)

        resp = _get(client, "/api/schedule", token)
        assert resp.status_code == 200
        assert len(resp.get_json()) >= 2

    def test_student_sees_own_batch(self, client, teacher_token, student_token):
        """Student sees entries for their batch + 'All Batches'."""
        t_token, _ = teacher_token
        s_token, _ = student_token
        _post_json(client, "/api/schedule", ENTRY, t_token)  # All Batches
        _post_json(client, "/api/schedule", {**ENTRY, "day": "Wednesday", "batch": "Unrelated-Batch"}, t_token)

        resp = _get(client, "/api/schedule", s_token)
        assert resp.status_code == 200
        # Student should at least see the "All Batches" entry
        days = [e["day"] for e in resp.get_json()]
        assert "Monday" in days


# ── Update Schedule Entry ───────────────────────────────────────────

class TestUpdateScheduleEntry:

    def test_teacher_updates_entry(self, client, teacher_token):
        """Teacher can update a schedule entry — 200."""
        token, _ = teacher_token
        create = _post_json(client, "/api/schedule", ENTRY, token)
        entry_id = create.get_json()["id"]

        resp = _put_json(client, f"/api/schedule/{entry_id}", {"subject": "Physics"}, token)
        assert resp.status_code == 200
        assert resp.get_json()["subject"] == "Physics"

    def test_student_forbidden(self, client, teacher_token, student_token):
        """Student cannot update a schedule entry — 403."""
        t_token, _ = teacher_token
        s_token, _ = student_token
        create = _post_json(client, "/api/schedule", ENTRY, t_token)
        entry_id = create.get_json()["id"]

        resp = _put_json(client, f"/api/schedule/{entry_id}", {"subject": "Physics"}, s_token)
        assert resp.status_code == 403

    def test_invalid_day_update_rejected(self, client, teacher_token):
        """Updating with invalid day name is rejected — 400."""
        token, _ = teacher_token
        create = _post_json(client, "/api/schedule", ENTRY, token)
        entry_id = create.get_json()["id"]

        resp = _put_json(client, f"/api/schedule/{entry_id}", {"day": "Funday"}, token)
        assert resp.status_code == 400


# ── Delete Schedule Entry ───────────────────────────────────────────

class TestDeleteScheduleEntry:

    def test_teacher_deletes_entry(self, client, teacher_token):
        """Teacher can delete a schedule entry — 200."""
        token, _ = teacher_token
        create = _post_json(client, "/api/schedule", ENTRY, token)
        entry_id = create.get_json()["id"]

        resp = _delete(client, f"/api/schedule/{entry_id}", token)
        assert resp.status_code == 200

    def test_student_forbidden(self, client, teacher_token, student_token):
        """Student cannot delete a schedule entry — 403."""
        t_token, _ = teacher_token
        s_token, _ = student_token
        create = _post_json(client, "/api/schedule", ENTRY, t_token)
        entry_id = create.get_json()["id"]

        resp = _delete(client, f"/api/schedule/{entry_id}", s_token)
        assert resp.status_code == 403
