import pytest
from marshmallow import ValidationError

from models import Experiment
from extensions import db

BASE_URL = "/api/simulation/experiments"


def _post_experiment(client, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(BASE_URL, json=payload, headers=headers)


def _experiment_payload(**overrides):
    payload = {
        "title": "Acid Base Experiment",
        "description": "Create a virtual chemistry experiment",
        "difficulty_level": 3,
        "simulation_config": {
            "reactions": [],
            "hazard_rules": [],
            "max_score": 100,
        },
    }
    payload.update(overrides)
    return payload


def test_simulation_experiments_create_teacher_success(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _post_experiment(client, _experiment_payload(), token=teacher_jwt)

    assert response.status_code == 201
    body = response.get_json()
    assert body["message"] == "Experiment created"
    assert "id" in body


def test_simulation_experiments_create_non_teacher_forbidden(client, student_token):
    student_jwt, _ = student_token

    response = _post_experiment(client, _experiment_payload(title="Student Lab"), token=student_jwt)

    assert response.status_code == 403
    assert "Unauthorized" in response.get_json().get("message", "")


def test_simulation_experiments_create_missing_required_field_returns_400(client, teacher_token):
    teacher_jwt, _ = teacher_token

    payload = _experiment_payload()
    payload.pop("title")

    with pytest.raises(ValidationError) as exc_info:
        _post_experiment(client, payload, token=teacher_jwt)

    assert "title" in exc_info.value.messages


def test_simulation_experiments_create_invalid_difficulty_returns_400(client, teacher_token):
    teacher_jwt, _ = teacher_token

    with pytest.raises(ValidationError) as exc_info:
        _post_experiment(
            client,
            _experiment_payload(difficulty_level=7),
            token=teacher_jwt,
        )

    assert "difficulty_level" in exc_info.value.messages


def test_simulation_experiments_create_without_token_returns_401(client):
    response = _post_experiment(client, _experiment_payload(), token=None)

    assert response.status_code == 401
