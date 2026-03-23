"""Tests for the /api/coaching/* endpoints."""

import json
import pytest


def _post_json(client, url, data, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(url, data=json.dumps(data), headers=headers)


def _get(client, url, token):
    return client.get(url, headers={"Authorization": f"Bearer {token}"})


def _delete(client, url, token):
    return client.delete(url, headers={"Authorization": f"Bearer {token}"})


# ── Create Coaching Class Tests ─────────────────────────────────────

class TestCreateCoachingClass:

    def test_teacher_creates_class(self, client, teacher_token):
        """Teacher can create a coaching class — 201."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/coaching", {
            "class_name": "JEE Physics Batch",
        }, token=token)
        assert resp.status_code == 201
        body = resp.get_json()
        assert body["class_name"] == "JEE Physics Batch"

    def test_student_cannot_create_class(self, client, student_token):
        """Student cannot create a coaching class — 403."""
        token, _ = student_token
        resp = _post_json(client, "/api/coaching", {
            "class_name": "Forbidden Class",
        }, token=token)
        assert resp.status_code == 403


# ── List Coaching Classes Tests ─────────────────────────────────────

class TestListCoachingClasses:

    def test_teacher_lists_all(self, client, teacher_token):
        """Teacher sees all coaching classes — 200."""
        token, _ = teacher_token
        _post_json(client, "/api/coaching", {"class_name": "Batch A"}, token=token)
        _post_json(client, "/api/coaching", {"class_name": "Batch B"}, token=token)

        resp = _get(client, "/api/coaching/all", token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert "sessions" in body
        # At least the 2 we created (+ sample_class from fixtures might exist)
        assert len(body["sessions"]) >= 2

    def test_student_lists_own_class(self, client, student_token):
        """Student sees only their own coaching class — 200."""
        token, _ = student_token
        resp = _get(client, "/api/coaching/all", token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert "sessions" in body


# ── Get Single Coaching Class Tests ─────────────────────────────────

class TestGetCoachingClass:

    def test_get_existing_class(self, client, teacher_token, sample_class):
        """Get existing coaching class — 200."""
        token, _ = teacher_token
        resp = _get(client, f"/api/coaching/{sample_class}", token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert body["class_name"] == "JEE Advanced Batch 1"

    def test_get_nonexistent_class(self, client, teacher_token):
        """Get nonexistent coaching class — 404."""
        token, _ = teacher_token
        resp = _get(client, "/api/coaching/999999", token)
        assert resp.status_code == 404


# ── Delete Coaching Class Tests ─────────────────────────────────────

class TestDeleteCoachingClass:

    def test_teacher_deletes_class(self, client, teacher_token):
        """Teacher can delete a coaching class — 200."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/coaching", {
            "class_name": "To Delete",
        }, token=token)
        class_id = resp.get_json()["id"]

        resp = _delete(client, f"/api/coaching/{class_id}", token)
        assert resp.status_code == 200

    def test_student_cannot_delete(self, client, student_token, sample_class):
        """Student cannot delete a coaching class — 403."""
        token, _ = student_token
        resp = _delete(client, f"/api/coaching/{sample_class}", token)
        assert resp.status_code == 403


# ── Batch Stats Tests ───────────────────────────────────────────────

class TestBatchStats:

    def test_teacher_gets_stats(self, client, teacher_token, sample_class):
        """Teacher gets batch student distribution stats — 200."""
        token, _ = teacher_token
        resp = _get(client, "/api/coaching/stats", token)
        assert resp.status_code == 200
        data = resp.get_json()
        assert isinstance(data, list)
        # sample_class should be in the stats
        class_ids = [s["id"] for s in data]
        assert sample_class in class_ids

    def test_student_cannot_access_stats(self, client, student_token):
        """Student cannot access batch stats — 403."""
        token, _ = student_token
        resp = _get(client, "/api/coaching/stats", token)
        assert resp.status_code == 403
