"""Tests for the /api/simulation/* endpoints."""

import json
import pytest


def _post_json(client, url, data, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(url, data=json.dumps(data), headers=headers)


def _get(client, url, token):
    return client.get(url, headers={"Authorization": f"Bearer {token}"})


SAMPLE_CONFIG = {
    "reactions": [
        {"chemicals": [1, 2], "result": {"product": "NaCl"}, "marks": 10},
    ],
    "hazard_rules": [
        {"chemicals": [1, 3], "effect": "Toxic fumes", "penalty": 5},
    ],
    "max_score": 100,
    "negative_mark_per_wrong": 10,
}


def _create_experiment(client, token):
    """Helper to create an experiment and return the response."""
    resp = _post_json(client, "/api/simulation/experiments", {
        "title": "Acid-Base Titration",
        "description": "Determine the concentration of an acid.",
        "difficulty_level": 3,
        "simulation_config": SAMPLE_CONFIG,
    }, token=token)
    return resp


def _create_and_get_id(client, token):
    """Create an experiment and return its ID via the list endpoint."""
    _create_experiment(client, token)
    resp = _get(client, "/api/simulation/experiments/all", token)
    exps = resp.get_json()["experiments"]
    return exps[-1]["id"]


# ── Create Experiment Tests ─────────────────────────────────────────

class TestCreateExperiment:

    def test_teacher_creates_experiment(self, client, teacher_token):
        """Teacher can create an experiment — 201."""
        token, _ = teacher_token
        resp = _create_experiment(client, token)
        assert resp.status_code == 201
        body = resp.get_json()
        assert body["message"] == "Experiment created"

    def test_student_cannot_create_experiment(self, client, student_token):
        """Student cannot create an experiment — 403."""
        token, _ = student_token
        resp = _create_experiment(client, token)
        assert resp.status_code == 403


# ── List Experiments Tests ──────────────────────────────────────────

class TestListExperiments:

    def test_teacher_lists_experiments(self, client, teacher_token):
        """Teacher can list experiments — 200."""
        token, _ = teacher_token
        _create_experiment(client, token)

        resp = _get(client, "/api/simulation/experiments/all", token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert "experiments" in body
        assert len(body["experiments"]) >= 1

    def test_student_lists_experiments(self, client, teacher_token, student_token):
        """Student can list experiments — 200."""
        t_token, _ = teacher_token
        s_token, _ = student_token
        _create_experiment(client, t_token)

        resp = _get(client, "/api/simulation/experiments/all", s_token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert "experiments" in body


# ── Start Experiment Tests ──────────────────────────────────────────

class TestStartExperiment:

    def test_student_starts_practice(self, client, teacher_token, student_token):
        """Student can start experiment in practice mode — 201."""
        t_token, _ = teacher_token
        s_token, _ = student_token

        exp_id = _create_and_get_id(client, t_token)

        resp = _post_json(client, f"/api/simulation/experiments/{exp_id}/start", {
            "mode": "practice",
        }, token=s_token)
        assert resp.status_code == 201
        body = resp.get_json()
        assert "attempt_id" in body

    def test_teacher_starts_demo(self, client, teacher_token):
        """Teacher can start experiment in demo mode — 201."""
        token, _ = teacher_token
        exp_id = _create_and_get_id(client, token)

        resp = _post_json(client, f"/api/simulation/experiments/{exp_id}/start", {
            "mode": "demo",
        }, token=token)
        assert resp.status_code == 201

    def test_start_nonexistent_experiment(self, client, student_token):
        """Starting nonexistent experiment — 404."""
        token, _ = student_token
        resp = _post_json(client, "/api/simulation/experiments/999999/start", {
            "mode": "practice",
        }, token=token)
        assert resp.status_code == 404


# ── Mix Chemicals Tests ─────────────────────────────────────────────

class TestMixChemicals:

    def test_mix_chemicals_success(self, client, teacher_token, student_token):
        """Student can mix chemicals in an active attempt — 200."""
        t_token, _ = teacher_token
        s_token, _ = student_token

        exp_id = _create_and_get_id(client, t_token)

        resp = _post_json(client, f"/api/simulation/experiments/{exp_id}/start", {
            "mode": "practice",
        }, token=s_token)
        attempt_id = resp.get_json()["attempt_id"]

        resp = _post_json(client, f"/api/simulation/attempts/{attempt_id}/mix", {
            "chemical_ids": [1, 2],
        }, token=s_token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert "result" in body
        assert "marks_awarded" in body

    def test_mix_nonexistent_attempt(self, client, student_token):
        """Mixing in nonexistent attempt — 404."""
        token, _ = student_token
        resp = _post_json(client, "/api/simulation/attempts/999999/mix", {
            "chemical_ids": [1, 2],
        }, token=token)
        assert resp.status_code == 404


# ── Submit Experiment Tests ─────────────────────────────────────────

class TestSubmitExperiment:

    def test_submit_practice_attempt(self, client, teacher_token, student_token):
        """Submitting a practice attempt returns a score — 200."""
        t_token, _ = teacher_token
        s_token, _ = student_token

        exp_id = _create_and_get_id(client, t_token)

        resp = _post_json(client, f"/api/simulation/experiments/{exp_id}/start", {
            "mode": "practice",
        }, token=s_token)
        attempt_id = resp.get_json()["attempt_id"]

        # Mix some chemicals
        _post_json(client, f"/api/simulation/attempts/{attempt_id}/mix", {
            "chemical_ids": [1, 2],
        }, token=s_token)

        resp = _post_json(client, f"/api/simulation/attempts/{attempt_id}/submit", {},
                          token=s_token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert "final_score" in body
        assert body["final_score"] is not None

    def test_submit_demo_returns_null_score(self, client, teacher_token):
        """Submitting a demo attempt returns null score — 200."""
        token, _ = teacher_token
        exp_id = _create_and_get_id(client, token)

        resp = _post_json(client, f"/api/simulation/experiments/{exp_id}/start", {
            "mode": "demo",
        }, token=token)
        attempt_id = resp.get_json()["attempt_id"]

        resp = _post_json(client, f"/api/simulation/attempts/{attempt_id}/submit", {},
                          token=token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert body["final_score"] is None

    def test_double_submit_rejected(self, client, teacher_token, student_token):
        """Cannot submit same attempt twice — 400."""
        t_token, _ = teacher_token
        s_token, _ = student_token

        exp_id = _create_and_get_id(client, t_token)

        resp = _post_json(client, f"/api/simulation/experiments/{exp_id}/start", {
            "mode": "practice",
        }, token=s_token)
        attempt_id = resp.get_json()["attempt_id"]

        _post_json(client, f"/api/simulation/attempts/{attempt_id}/submit", {},
                   token=s_token)
        resp = _post_json(client, f"/api/simulation/attempts/{attempt_id}/submit", {},
                          token=s_token)
        assert resp.status_code == 400

    def test_submit_nonexistent_attempt(self, client, student_token):
        """Submitting nonexistent attempt — 404."""
        token, _ = student_token
        resp = _post_json(client, "/api/simulation/attempts/999999/submit", {},
                          token=token)
        assert resp.status_code == 404
