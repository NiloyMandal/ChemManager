"""Tests for the /api/assignments/* endpoints."""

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


def _delete(client, url, token):
    return client.delete(url, headers={"Authorization": f"Bearer {token}"})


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

    def test_create_assignment_with_null_deadline(self, client, teacher_token, sample_class):
        """Teacher can create an assignment when deadline is explicitly null."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/assignments", {
            "title": "Null Deadline Quiz",
            "level": 2,
            "class_id": sample_class,
            "deadline": None,
        }, token=token)
        assert resp.status_code == 201
        body = resp.get_json()
        assert body["title"] == "Null Deadline Quiz"
        assert body["deadline"] is None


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


# ── Edit / Delete Assignment ────────────────────────────────────────

class TestEditDeleteAssignment:

    def _create_assignment(self, client, token, class_id):
        resp = _post_json(client, "/api/assignments", {
            "title": "Edit Test",
            "level": 2,
            "class_id": class_id,
        }, token=token)
        return resp.get_json()["id"]

    def test_edit_assignment_as_teacher(self, client, teacher_token, sample_class):
        token, _ = teacher_token
        aid = self._create_assignment(client, token, sample_class)
        resp = _put_json(client, f"/api/assignments/{aid}", {
            "title": "Updated Title",
            "level": 4,
        }, token=token)
        assert resp.status_code == 200
        # Verify the change
        detail = _get(client, f"/api/assignments/{aid}", token).get_json()
        assert detail["title"] == "Updated Title"
        assert detail["level"] == 4

    def test_edit_assignment_student_forbidden(self, client, student_token, teacher_token, sample_class):
        t_token, _ = teacher_token
        aid = self._create_assignment(client, t_token, sample_class)
        s_token, _ = student_token
        resp = _put_json(client, f"/api/assignments/{aid}", {
            "title": "Hack",
        }, token=s_token)
        assert resp.status_code == 403

    def test_delete_assignment_as_teacher(self, client, teacher_token, sample_class):
        token, _ = teacher_token
        aid = self._create_assignment(client, token, sample_class)
        resp = _delete(client, f"/api/assignments/{aid}", token)
        assert resp.status_code == 200
        # Verify it's gone
        resp2 = _get(client, f"/api/assignments/{aid}", token)
        assert resp2.status_code == 404

    def test_delete_assignment_student_forbidden(self, client, student_token, teacher_token, sample_class):
        t_token, _ = teacher_token
        aid = self._create_assignment(client, t_token, sample_class)
        s_token, _ = student_token
        resp = _delete(client, f"/api/assignments/{aid}", s_token)
        assert resp.status_code == 403


# ── Edit / Delete Question ──────────────────────────────────────────

class TestEditDeleteQuestion:

    def _setup(self, client, token, class_id):
        """Create assignment + question, return (assignment_id, question_id)."""
        aid = _post_json(client, "/api/assignments", {
            "title": "Q Edit Test", "level": 1, "class_id": class_id,
        }, token=token).get_json()["id"]
        _post_json(client, f"/api/assignments/{aid}/question", {
            "text": "Original question",
        }, token=token)
        qid = _get(client, f"/api/assignments/{aid}", token).get_json()["questions"][0]["id"]
        return aid, qid

    def test_edit_question(self, client, teacher_token, sample_class):
        token, _ = teacher_token
        aid, qid = self._setup(client, token, sample_class)
        resp = _put_json(client, f"/api/assignments/{aid}/question/{qid}", {
            "text": "Updated question",
        }, token=token)
        assert resp.status_code == 200
        detail = _get(client, f"/api/assignments/{aid}", token).get_json()
        assert detail["questions"][0]["text"] == "Updated question"

    def test_edit_question_student_forbidden(self, client, student_token, teacher_token, sample_class):
        t_token, _ = teacher_token
        aid, qid = self._setup(client, t_token, sample_class)
        s_token, _ = student_token
        resp = _put_json(client, f"/api/assignments/{aid}/question/{qid}", {
            "text": "Hack",
        }, token=s_token)
        assert resp.status_code == 403

    def test_delete_question(self, client, teacher_token, sample_class):
        token, _ = teacher_token
        aid, qid = self._setup(client, token, sample_class)
        resp = _delete(client, f"/api/assignments/{aid}/question/{qid}", token)
        assert resp.status_code == 200
        detail = _get(client, f"/api/assignments/{aid}", token).get_json()
        assert len(detail["questions"]) == 0


# ── Edit / Delete Option ────────────────────────────────────────────

class TestEditDeleteOption:

    def _setup(self, client, token, class_id):
        """Create assignment + question + option, return (question_id, option_id, assignment_id)."""
        aid = _post_json(client, "/api/assignments", {
            "title": "Opt Edit Test", "level": 1, "class_id": class_id,
        }, token=token).get_json()["id"]
        _post_json(client, f"/api/assignments/{aid}/question", {
            "text": "Some question",
        }, token=token)
        qid = _get(client, f"/api/assignments/{aid}", token).get_json()["questions"][0]["id"]
        _post_json(client, f"/api/assignments/question/{qid}/option", {
            "option_text": "Original", "is_correct": False,
        }, token=token)
        oid = _get(client, f"/api/assignments/{aid}", token).get_json()["questions"][0]["options"][0]["id"]
        return qid, oid, aid

    def test_edit_option(self, client, teacher_token, sample_class):
        token, _ = teacher_token
        qid, oid, aid = self._setup(client, token, sample_class)
        resp = _put_json(client, f"/api/assignments/question/{qid}/option/{oid}", {
            "option_text": "Updated option",
            "is_correct": True,
        }, token=token)
        assert resp.status_code == 200

    def test_edit_option_student_forbidden(self, client, student_token, teacher_token, sample_class):
        t_token, _ = teacher_token
        qid, oid, aid = self._setup(client, t_token, sample_class)
        s_token, _ = student_token
        resp = _put_json(client, f"/api/assignments/question/{qid}/option/{oid}", {
            "option_text": "Hack",
        }, token=s_token)
        assert resp.status_code == 403

    def test_delete_option(self, client, teacher_token, sample_class):
        token, _ = teacher_token
        qid, oid, aid = self._setup(client, token, sample_class)
        resp = _delete(client, f"/api/assignments/question/{qid}/option/{oid}", token)
        assert resp.status_code == 200
        detail = _get(client, f"/api/assignments/{aid}", token).get_json()
        assert len(detail["questions"][0]["options"]) == 0
