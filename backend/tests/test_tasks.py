"""Tests for the /api/tasks/* endpoints (weekly study planner)."""

import json
import pytest
from datetime import date, timedelta
from unittest.mock import patch


def _post_json(client, url, data, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(url, data=json.dumps(data), headers=headers)


def _get(client, url, token):
    return client.get(url, headers={"Authorization": f"Bearer {token}"})


MOCK_WEEKLY_PLAN = {
    "weekly_plan": {
        "Monday": ["Revise Chemistry Ch. 1"],
        "Tuesday": ["Practice Math problems"],
        "Wednesday": ["Physics lab prep"],
        "Thursday": ["Mock test review"],
        "Friday": ["Biology diagrams"],
        "Saturday": ["Revision"],
        "Sunday": ["Rest"],
    },
    "raw_text": "A balanced study plan for the week.",
}


# ── Create Weekly Plan Tests ────────────────────────────────────────

class TestCreateWeeklyPlan:

    @patch("api.task.generate_weekly_plan", return_value=MOCK_WEEKLY_PLAN)
    def test_create_plan_as_student(self, mock_genai, client, student_token):
        """Student can create a weekly plan — 201."""
        token, _ = student_token
        resp = _post_json(client, "/api/tasks/weekly-plan", {}, token=token)
        assert resp.status_code == 201
        body = resp.get_json()
        assert "task_id" in body
        assert "weekly_plan" in body
        assert "Monday" in body["weekly_plan"]
        mock_genai.assert_called_once()

    def test_create_plan_as_teacher_forbidden(self, client, teacher_token):
        """Teachers cannot create weekly plans — 403."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/tasks/weekly-plan", {}, token=token)
        assert resp.status_code == 403

    @patch("api.task.generate_weekly_plan", return_value=MOCK_WEEKLY_PLAN)
    def test_create_plan_with_preferences(self, mock_genai, client, student_token):
        """Student can provide preferences and context."""
        token, _ = student_token
        payload = {
            "preferences": "Focus on weak subjects",
            "performance_summary": "Scored 60% in last test",
            "issues": "Struggling with calculus",
        }
        resp = _post_json(client, "/api/tasks/weekly-plan", payload, token=token)
        assert resp.status_code == 201
        # Verify preferences were passed to GenAI
        call_args = mock_genai.call_args[0][0]
        assert call_args["preferences"] == "Focus on weak subjects"
        assert call_args["performance_summary"] == "Scored 60% in last test"
        assert call_args["issues"] == "Struggling with calculus"

    @patch("api.task.generate_weekly_plan", return_value=MOCK_WEEKLY_PLAN)
    def test_create_plan_with_week_start(self, mock_genai, client, student_token):
        """Student can specify week_start date."""
        token, _ = student_token
        next_monday = date.today() - timedelta(days=date.today().weekday()) + timedelta(weeks=1)
        payload = {"week_start": next_monday.isoformat()}
        resp = _post_json(client, "/api/tasks/weekly-plan", payload, token=token)
        assert resp.status_code == 201
        body = resp.get_json()
        assert body["week_start"] == next_monday.isoformat()

    @patch("api.task.generate_weekly_plan", side_effect=RuntimeError("Gemini HTTP error: 429"))
    def test_create_plan_genai_failure(self, mock_genai, client, student_token):
        """GenAI failure returns 500."""
        token, _ = student_token
        resp = _post_json(client, "/api/tasks/weekly-plan", {}, token=token)
        assert resp.status_code == 500

    @patch("api.task.generate_weekly_plan", return_value=MOCK_WEEKLY_PLAN)
    def test_create_plan_updates_existing(self, mock_genai, client, student_token):
        """Creating a plan for the same week updates the existing record."""
        token, _ = student_token
        # First creation
        resp1 = _post_json(client, "/api/tasks/weekly-plan", {}, token=token)
        assert resp1.status_code == 201
        task_id_1 = resp1.get_json()["task_id"]

        # Second creation for same week — should update, not duplicate
        resp2 = _post_json(client, "/api/tasks/weekly-plan", {}, token=token)
        assert resp2.status_code == 201
        task_id_2 = resp2.get_json()["task_id"]
        assert task_id_1 == task_id_2

    @patch("api.task.generate_weekly_plan", return_value=MOCK_WEEKLY_PLAN)
    def test_create_plan_with_assignments(self, mock_genai, client, student_token):
        """UI-provided assignments are forwarded to GenAI."""
        token, _ = student_token
        payload = {
            "assignments": [
                {"title": "Math Homework", "deadline": date.today().isoformat()},
            ]
        }
        resp = _post_json(client, "/api/tasks/weekly-plan", payload, token=token)
        assert resp.status_code == 201
        call_args = mock_genai.call_args[0][0]
        titles = [a["title"] for a in call_args["assignments"]]
        assert "Math Homework" in titles


# ── Get Latest Plan Tests ───────────────────────────────────────────

class TestGetLatestPlan:

    def test_get_latest_no_plans(self, client, student_token):
        """No plans yet returns 404."""
        token, _ = student_token
        resp = _get(client, "/api/tasks/latest", token)
        assert resp.status_code == 404

    @patch("api.task.generate_weekly_plan", return_value=MOCK_WEEKLY_PLAN)
    def test_get_latest_success(self, mock_genai, client, student_token):
        """After creating a plan, latest returns it."""
        token, _ = student_token
        # Create a plan first
        _post_json(client, "/api/tasks/weekly-plan", {}, token=token)

        resp = _get(client, "/api/tasks/latest", token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert "weekly_plan" in body
        assert "Monday" in body["weekly_plan"]
        assert body["raw_text"] == "A balanced study plan for the week."

    def test_get_latest_as_teacher_forbidden(self, client, teacher_token):
        """Teachers cannot view student plans — 403."""
        token, _ = teacher_token
        resp = _get(client, "/api/tasks/latest", token)
        assert resp.status_code == 403


# ── Input Validation Tests ──────────────────────────────────────────

class TestTaskInputValidation:

    def test_preferences_too_long(self, client, student_token):
        """Preferences exceeding 2000 chars are rejected."""
        token, _ = student_token
        payload = {"preferences": "x" * 2001}
        resp = _post_json(client, "/api/tasks/weekly-plan", payload, token=token)
        assert resp.status_code == 400

    def test_performance_summary_too_long(self, client, student_token):
        """Performance summary exceeding 2000 chars is rejected."""
        token, _ = student_token
        payload = {"performance_summary": "x" * 2001}
        resp = _post_json(client, "/api/tasks/weekly-plan", payload, token=token)
        assert resp.status_code == 400

    def test_issues_too_long(self, client, student_token):
        """Issues exceeding 2000 chars is rejected."""
        token, _ = student_token
        payload = {"issues": "x" * 2001}
        resp = _post_json(client, "/api/tasks/weekly-plan", payload, token=token)
        assert resp.status_code == 400
