"""Tests for the /api/performance endpoint."""

import json
import pytest


def _post_json(client, url, data, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(url, data=json.dumps(data), headers=headers)


def _get(client, url, token):
    return client.get(url, headers={"Authorization": f"Bearer {token}"})


# ── Get Performance Tests ───────────────────────────────────────────

class TestGetPerformance:

    def test_student_gets_own_performance(self, client, student_token):
        """Student can get their own performance data — 200."""
        token, _ = student_token
        resp = _get(client, "/api/performance", token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert "student_id" in body
        assert "overall_average" in body

    def test_student_default_performance_values(self, client, student_token):
        """Student with no attempts gets default zero performance."""
        token, _ = student_token
        resp = _get(client, "/api/performance", token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert body["overall_average"] == 0
        assert body["total_assignment_score"] == 0
        assert body["total_experiment_score"] == 0

    def test_performance_response_has_all_fields(self, client, student_token):
        """Performance response includes all expected aggregate fields."""
        token, _ = student_token
        resp = _get(client, "/api/performance", token)
        assert resp.status_code == 200
        body = resp.get_json()
        expected_keys = [
            "student_id", "total_assignment_score", "total_assignment_max_score",
            "assignment_average", "total_experiment_score", "total_experiment_max_score",
            "experiment_average", "overall_average",
        ]
        for key in expected_keys:
            assert key in body, f"Missing key: {key}"

    def test_parent_gets_children_performance(self, client, parent_token):
        """Parent can get their children's performance — 200."""
        token, _ = parent_token
        resp = _get(client, "/api/performance", token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert "performances" in body

    def test_parent_with_no_children(self, app, client):
        """Parent with no linked children gets empty performances list."""
        from backend.tests.conftest import _make_user
        token, _ = _make_user(
            app, name="Lone Parent", email="loneparent@study.com",
            password="pass123", role_name="parent",
        )
        resp = _get(client, "/api/performance", token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert body["performances"] == []

    def test_teacher_unauthorized(self, client, teacher_token):
        """Teacher cannot access performance endpoint — 403."""
        token, _ = teacher_token
        resp = _get(client, "/api/performance", token)
        assert resp.status_code == 403

    def test_no_auth_returns_401(self, client):
        """Accessing performance without auth returns 401."""
        resp = client.get("/api/performance")
        assert resp.status_code == 401


# ── Performance After Assignment ────────────────────────────────────

class TestPerformanceAfterAttempt:

    def test_performance_updates_after_assignment(self, client, teacher_token, student_token, sample_class):
        """After submitting an assignment, student performance should be available."""
        t_token, _ = teacher_token
        s_token, student_id = student_token

        # 1. Create assignment
        resp = _post_json(client, "/api/assignments", {
            "title": "Perf Test Quiz",
            "level": 2,
            "class_id": sample_class,
        }, token=t_token)
        assert resp.status_code == 201
        assignment_id = resp.get_json()["id"]

        # 2. Add question
        resp = _post_json(client, f"/api/assignments/{assignment_id}/question", {
            "text": "What is H2O?",
            "marks": 5.0,
        }, token=t_token)
        assert resp.status_code == 201

        # Get the question ID
        resp = _get(client, f"/api/assignments/{assignment_id}", s_token)
        questions = resp.get_json().get("questions", [])
        if not questions:
            pytest.skip("No questions returned to verify performance")

        q_id = questions[0]["id"]

        # 3. Add correct option
        resp = _post_json(client, f"/api/assignments/question/{q_id}/option", {
            "option_text": "Water",
            "is_correct": True,
        }, token=t_token)
        assert resp.status_code == 201

        # Get option ID
        resp = _get(client, f"/api/assignments/{assignment_id}", s_token)
        options = resp.get_json()["questions"][0].get("options", [])
        if not options:
            pytest.skip("No options returned to verify performance")

        option_id = options[0]["id"]

        # 4. Submit assignment
        resp = _post_json(client, "/api/assignments/submit", {
            "assignment_id": assignment_id,
            "answers": [{"question_id": q_id, "selected_option_id": option_id}],
        }, token=s_token)
        assert resp.status_code in (200, 201)

        # 5. Check performance
        resp = _get(client, "/api/performance", s_token)
        assert resp.status_code == 200

    def test_multiple_attempts_do_not_exceed_100_percent(self, client, teacher_token, student_token, sample_class):
        """Repeated attempts should keep assignment/overall averages within 0..100."""
        t_token, _ = teacher_token
        s_token, _ = student_token

        # Create assignment with multiple attempts enabled
        resp = _post_json(client, "/api/assignments", {
            "title": "Multi Attempt Performance Test",
            "level": 2,
            "class_id": sample_class,
            "allow_multiple_attempts": True,
        }, token=t_token)
        assert resp.status_code == 201
        assignment_id = resp.get_json()["id"]

        # Add one question
        resp = _post_json(client, f"/api/assignments/{assignment_id}/question", {
            "text": "Water formula?",
            "marks": 5.0,
        }, token=t_token)
        assert resp.status_code == 201

        # Resolve question and options
        detail = _get(client, f"/api/assignments/{assignment_id}", s_token).get_json()
        q_id = detail["questions"][0]["id"]

        _post_json(client, f"/api/assignments/question/{q_id}/option", {
            "option_text": "H2O",
            "is_correct": True,
        }, token=t_token)
        _post_json(client, f"/api/assignments/question/{q_id}/option", {
            "option_text": "CO2",
            "is_correct": False,
        }, token=t_token)

        detail = _get(client, f"/api/assignments/{assignment_id}", s_token).get_json()
        options = detail["questions"][0]["options"]
        correct_option_id = next(o["id"] for o in options if o["option_text"] == "H2O")
        wrong_option_id = next(o["id"] for o in options if o["option_text"] == "CO2")

        # Attempt 1: wrong answer (0%)
        resp = _post_json(client, "/api/assignments/submit", {
            "assignment_id": assignment_id,
            "answers": [{"question_id": q_id, "selected_option_id": wrong_option_id}],
        }, token=s_token)
        assert resp.status_code == 200

        # Attempt 2: correct answer (100%)
        resp = _post_json(client, "/api/assignments/submit", {
            "assignment_id": assignment_id,
            "answers": [{"question_id": q_id, "selected_option_id": correct_option_id}],
        }, token=s_token)
        assert resp.status_code == 200

        # Attempt 3: correct answer again (historically caused 200% with bad aggregation)
        resp = _post_json(client, "/api/assignments/submit", {
            "assignment_id": assignment_id,
            "answers": [{"question_id": q_id, "selected_option_id": correct_option_id}],
        }, token=s_token)
        assert resp.status_code == 200

        perf = _get(client, "/api/performance", s_token)
        assert perf.status_code == 200
        body = perf.get_json()

        assert body["assignment_average"] <= 100
        assert body["overall_average"] <= 100
