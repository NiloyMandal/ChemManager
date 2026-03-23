"""Tests for the /api/announcements/* endpoints."""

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


# ── Create Announcement Tests ───────────────────────────────────────

class TestCreateAnnouncement:

    def test_create_global_announcement(self, client, teacher_token):
        """Teacher can create a global announcement (no batch_id) — 201."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/announcements", {
            "title": "Welcome to the new semester",
            "body": "Classes start Monday.",
        }, token=token)
        assert resp.status_code == 201
        body = resp.get_json()
        assert body["title"] == "Welcome to the new semester"
        assert body["batch_id"] is None

    def test_create_batch_announcement(self, client, teacher_token, sample_class):
        """Teacher can create a batch-specific announcement — 201."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/announcements", {
            "title": "Batch Exam Schedule",
            "body": "Exam on Friday.",
            "batch_id": sample_class,
        }, token=token)
        assert resp.status_code == 201
        body = resp.get_json()
        assert body["batch_id"] == sample_class

    def test_student_cannot_create_announcement(self, client, student_token):
        """Students cannot create announcements — 403."""
        token, _ = student_token
        resp = _post_json(client, "/api/announcements", {
            "title": "Student announcement",
        }, token=token)
        assert resp.status_code == 403


# ── List Announcements Tests ────────────────────────────────────────

class TestListAnnouncements:

    def test_teacher_sees_all_announcements(self, client, teacher_token, sample_class):
        """Teacher sees all announcements — 200."""
        token, _ = teacher_token
        # Create global + batch
        _post_json(client, "/api/announcements", {
            "title": "Global Ann",
        }, token=token)
        _post_json(client, "/api/announcements", {
            "title": "Batch Ann",
            "batch_id": sample_class,
        }, token=token)

        resp = _get(client, "/api/announcements", token)
        assert resp.status_code == 200
        data = resp.get_json()
        assert len(data) >= 2

    def test_student_sees_own_batch_and_global(self, client, teacher_token, student_token, sample_class):
        """Student sees global + own batch announcements — 200."""
        t_token, _ = teacher_token
        s_token, _ = student_token

        _post_json(client, "/api/announcements", {"title": "Global"}, token=t_token)
        _post_json(client, "/api/announcements", {
            "title": "My Batch",
            "batch_id": sample_class,
        }, token=t_token)

        resp = _get(client, "/api/announcements", s_token)
        assert resp.status_code == 200
        data = resp.get_json()
        titles = [a["title"] for a in data]
        assert "Global" in titles
        assert "My Batch" in titles

    def test_parent_sees_children_batch_and_global(self, client, teacher_token, parent_token, sample_class):
        """Parent sees global + children's batch announcements — 200."""
        t_token, _ = teacher_token
        p_token, _ = parent_token

        _post_json(client, "/api/announcements", {"title": "Global"}, token=t_token)
        _post_json(client, "/api/announcements", {
            "title": "Child Batch",
            "batch_id": sample_class,
        }, token=t_token)

        resp = _get(client, "/api/announcements", p_token)
        assert resp.status_code == 200
        data = resp.get_json()
        titles = [a["title"] for a in data]
        assert "Global" in titles
        assert "Child Batch" in titles


# ── Delete Announcement Tests ───────────────────────────────────────

class TestDeleteAnnouncement:

    def test_teacher_deletes_announcement(self, client, teacher_token):
        """Teacher can delete an announcement — 200."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/announcements", {
            "title": "To Delete",
        }, token=token)
        ann_id = resp.get_json()["id"]

        resp = _delete(client, f"/api/announcements/{ann_id}", token)
        assert resp.status_code == 200

    def test_student_cannot_delete(self, client, teacher_token, student_token):
        """Student cannot delete announcements — 403."""
        t_token, _ = teacher_token
        s_token, _ = student_token
        resp = _post_json(client, "/api/announcements", {
            "title": "Not yours",
        }, token=t_token)
        ann_id = resp.get_json()["id"]

        resp = _delete(client, f"/api/announcements/{ann_id}", s_token)
        assert resp.status_code == 403

    def test_delete_nonexistent(self, client, teacher_token):
        """Deleting nonexistent announcement — 404."""
        token, _ = teacher_token
        resp = _delete(client, "/api/announcements/999999", token)
        assert resp.status_code == 404
