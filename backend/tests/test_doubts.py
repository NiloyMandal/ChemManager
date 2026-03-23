"""Tests for the /api/doubts/* endpoints."""

import json
import pytest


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


# ── Post Doubt Tests ────────────────────────────────────────────────

class TestPostDoubt:

    def test_student_posts_doubt(self, client, student_token):
        """Student can post a doubt — 201."""
        token, _ = student_token
        resp = _post_json(client, "/api/doubts", {
            "question_text": "What is the difference between SN1 and SN2?",
        }, token=token)
        assert resp.status_code == 201
        body = resp.get_json()
        assert body["question_text"] == "What is the difference between SN1 and SN2?"
        assert body["status"] == "pending"

    def test_teacher_cannot_post_doubt(self, client, teacher_token):
        """Teacher cannot post a doubt — 403."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/doubts", {
            "question_text": "Teacher question",
        }, token=token)
        assert resp.status_code == 403


# ── Pending Doubts Tests ────────────────────────────────────────────

class TestPendingDoubts:

    def test_teacher_sees_pending(self, client, teacher_token, student_token):
        """Teacher can see pending doubts — 200."""
        s_token, _ = student_token
        t_token, _ = teacher_token

        _post_json(client, "/api/doubts", {
            "question_text": "Pending question",
        }, token=s_token)

        resp = _get(client, "/api/doubts/pending", t_token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert "pending_doubts" in body
        assert len(body["pending_doubts"]) >= 1

    def test_student_cannot_access_pending(self, client, student_token):
        """Student cannot view pending doubts list — 403."""
        token, _ = student_token
        resp = _get(client, "/api/doubts/pending", token)
        assert resp.status_code == 403


# ── Reply Doubt Tests ───────────────────────────────────────────────

class TestReplyDoubt:

    def test_teacher_replies_to_doubt(self, client, teacher_token, student_token):
        """Teacher can reply to a doubt, status becomes resolved — 200."""
        s_token, _ = student_token
        t_token, _ = teacher_token

        resp = _post_json(client, "/api/doubts", {
            "question_text": "What is molarity?",
        }, token=s_token)
        doubt_id = resp.get_json()["id"]

        resp = _put_json(client, f"/api/doubts/{doubt_id}/reply", {
            "tutor_reply": "Moles of solute per liter of solution.",
        }, t_token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert body["status"] == "resolved"
        assert body["tutor_reply"] == "Moles of solute per liter of solution."

    def test_student_cannot_reply(self, client, student_token):
        """Student cannot reply to a doubt — 403."""
        token, _ = student_token
        # Create doubt first
        resp = _post_json(client, "/api/doubts", {
            "question_text": "Some question",
        }, token=token)
        doubt_id = resp.get_json()["id"]

        resp = _put_json(client, f"/api/doubts/{doubt_id}/reply", {
            "tutor_reply": "Trying to reply",
        }, token)
        assert resp.status_code == 403

    def test_reply_nonexistent_doubt(self, client, teacher_token):
        """Replying to nonexistent doubt — 404."""
        token, _ = teacher_token
        resp = _put_json(client, "/api/doubts/999999/reply", {
            "tutor_reply": "Reply",
        }, token)
        assert resp.status_code == 404


# ── My Doubts Tests ─────────────────────────────────────────────────

class TestMyDoubts:

    def test_student_sees_own_doubts(self, client, student_token):
        """Student can see their own doubts — 200."""
        token, _ = student_token
        _post_json(client, "/api/doubts", {
            "question_text": "My question",
        }, token=token)

        resp = _get(client, "/api/doubts/my", token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert "my_doubts" in body
        assert len(body["my_doubts"]) >= 1

    def test_teacher_cannot_access_my_doubts(self, client, teacher_token):
        """Teacher cannot access /doubts/my — 403."""
        token, _ = teacher_token
        resp = _get(client, "/api/doubts/my", token)
        assert resp.status_code == 403
