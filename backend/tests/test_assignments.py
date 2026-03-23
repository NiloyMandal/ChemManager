"""Tests for the /api/assignments/* endpoints."""

import json
import pytest


def _post_json(client, url, data, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(url, data=json.dumps(data), headers=headers)


def _get(client, url, token):
    return client.get(url, headers={"Authorization": f"Bearer {token}"})


# ── Create Assignment Tests ─────────────────────────────────────────

class TestCreateAssignment:

    def test_create_assignment_as_teacher(self, client, teacher_token, sample_class):
        """Teacher can create an assignment — 201."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/assignments", {
            "title": "Organic Chemistry Quiz",
            "level": 3,
            "class_id": sample_class,
        }, token=token)
        assert resp.status_code == 201
        body = resp.get_json()
        assert body["title"] == "Organic Chemistry Quiz"
        assert body["level"] == 3

    def test_create_assignment_as_student_forbidden(self, client, student_token):
        """Students cannot create assignments — 403."""
        token, _ = student_token
        resp = _post_json(client, "/api/assignments", {
            "title": "Sneaky Assignment",
            "level": 1,
        }, token=token)
        assert resp.status_code == 403


# ── Get Assignments By Level ────────────────────────────────────────

class TestGetAssignmentsByLevel:

    def test_get_assignments_by_level(self, client, teacher_token, sample_class):
        """Listing assignments by level returns the created ones."""
        token, _ = teacher_token
        # Create two assignments at level 2
        _post_json(client, "/api/assignments", {
            "title": "Level 2 - A",
            "level": 2,
            "class_id": sample_class,
        }, token=token)
        _post_json(client, "/api/assignments", {
            "title": "Level 2 - B",
            "level": 2,
        }, token=token)

        resp = _get(client, "/api/assignments/level/2", token)
        assert resp.status_code == 200
        data = resp.get_json()
        assert isinstance(data, list)
        titles = [a["title"] for a in data]
        assert "Level 2 - A" in titles
        assert "Level 2 - B" in titles


# ── Add Question & Option ──────────────────────────────────────────

class TestAddQuestionAndOption:

    def _create_assignment(self, client, token, class_id):
        resp = _post_json(client, "/api/assignments", {
            "title": "Quiz for Questions",
            "level": 1,
            "class_id": class_id,
        }, token=token)
        return resp.get_json()["id"]

    def test_add_question_to_assignment(self, client, teacher_token, sample_class):
        """Teacher can add a question to an assignment."""
        token, _ = teacher_token
        aid = self._create_assignment(client, token, sample_class)

        resp = _post_json(client, f"/api/assignments/{aid}/question", {
            "text": "What is the atomic number of Carbon?",
            "marks": 2.0,
            "negative_marks": 0.5,
        }, token=token)
        assert resp.status_code == 201

    def test_add_option_to_question(self, client, teacher_token, sample_class):
        """Teacher can add answer options to a question."""
        token, _ = teacher_token
        aid = self._create_assignment(client, token, sample_class)

        # Add a question first
        q_resp = _post_json(client, f"/api/assignments/{aid}/question", {
            "text": "What is H2O?",
        }, token=token)
        assert q_resp.status_code == 201

        # Get the question id — fetch assignment details
        detail_resp = _get(client, f"/api/assignments/{aid}", token)
        qid = detail_resp.get_json()["questions"][0]["id"]

        # Add option
        resp = _post_json(client, f"/api/assignments/question/{qid}/option", {
            "option_text": "Water",
            "is_correct": True,
        }, token=token)
        assert resp.status_code == 201
