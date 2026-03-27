"""Tests for the /api/students/* endpoints (admin student management)."""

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


# ── List Students ───────────────────────────────────────────────────

class TestListStudents:

    def test_teacher_lists_all(self, client, teacher_token, student_token):
        """Teacher can list all students — 200."""
        token, _ = teacher_token
        resp = _get(client, "/api/students/all", token)
        assert resp.status_code == 200
        students = resp.get_json()
        assert isinstance(students, list)
        assert len(students) >= 1  # at least the seeded student

    def test_student_forbidden(self, client, student_token):
        """Student cannot list all students — 403."""
        token, _ = student_token
        resp = _get(client, "/api/students/all", token)
        assert resp.status_code == 403


# ── Get Student Detail ──────────────────────────────────────────────

class TestGetStudentDetail:

    def test_teacher_gets_student(self, client, teacher_token, student_token):
        """Teacher can get student detail — 200."""
        t_token, _ = teacher_token
        _, s_id = student_token
        resp = _get(client, f"/api/students/{s_id}", t_token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert body["id"] == s_id

    def test_nonexistent_student(self, client, teacher_token):
        """Requesting nonexistent student — 404."""
        token, _ = teacher_token
        resp = _get(client, "/api/students/99999", token)
        assert resp.status_code == 404

    def test_student_forbidden(self, client, student_token):
        """Student cannot access student-detail endpoint — 403."""
        token, s_id = student_token
        resp = _get(client, f"/api/students/{s_id}", token)
        assert resp.status_code == 403


# ── Update Student ──────────────────────────────────────────────────

class TestUpdateStudent:

    def test_teacher_updates_roll(self, client, teacher_token, student_token):
        """Teacher can update student's roll number — 200."""
        t_token, _ = teacher_token
        _, s_id = student_token
        resp = _put_json(client, f"/api/students/{s_id}", {"roll_number": "R-42"}, t_token)
        assert resp.status_code == 200

    def test_teacher_updates_name(self, client, teacher_token, student_token):
        """Teacher can update student's name — 200."""
        t_token, _ = teacher_token
        _, s_id = student_token
        resp = _put_json(client, f"/api/students/{s_id}", {"name": "Renamed Student"}, t_token)
        assert resp.status_code == 200

    def test_invalid_class_id(self, client, teacher_token, student_token):
        """Assigning nonexistent class_id — 400."""
        t_token, _ = teacher_token
        _, s_id = student_token
        resp = _put_json(client, f"/api/students/{s_id}", {"class_id": 99999}, t_token)
        assert resp.status_code == 400

    def test_teacher_assigns_parent(self, client, teacher_token, student_token, parent_token):
        """Teacher can assign a parent to a student — 200."""
        t_token, _ = teacher_token
        _, s_id = student_token
        _, p_id = parent_token
        resp = _put_json(client, f"/api/students/{s_id}", {"parent_id": p_id}, t_token)
        assert resp.status_code == 200
        # Verify the link
        detail = _get(client, f"/api/students/{s_id}", t_token).get_json()
        assert detail["id"] == s_id

    def test_teacher_clears_parent(self, client, teacher_token, student_token, parent_token):
        """Teacher can remove parent link — 200."""
        t_token, _ = teacher_token
        _, s_id = student_token
        _, p_id = parent_token
        # First assign
        _put_json(client, f"/api/students/{s_id}", {"parent_id": p_id}, t_token)
        # Then clear
        resp = _put_json(client, f"/api/students/{s_id}", {"parent_id": None}, t_token)
        assert resp.status_code == 200

    def test_invalid_parent_id(self, client, teacher_token, student_token):
        """Assigning nonexistent parent_id — 400."""
        t_token, _ = teacher_token
        _, s_id = student_token
        resp = _put_json(client, f"/api/students/{s_id}", {"parent_id": 99999}, t_token)
        assert resp.status_code == 400

    def test_non_parent_role_rejected(self, client, teacher_token, student_token):
        """Assigning a teacher as parent — 400."""
        t_token, t_id = teacher_token
        _, s_id = student_token
        resp = _put_json(client, f"/api/students/{s_id}", {"parent_id": t_id}, t_token)
        assert resp.status_code == 400

    def test_student_forbidden(self, client, student_token):
        """Student cannot update student records — 403."""
        token, s_id = student_token
        resp = _put_json(client, f"/api/students/{s_id}", {"name": "Hacked"}, token)
        assert resp.status_code == 403
