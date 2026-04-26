import pytest
from marshmallow import ValidationError

from models import Experiment, ExperimentAttempt
from extensions import db

BASE_URL_FMT = "/api/simulation/experiments/{experiment_id}/start"


def _post_start(client, experiment_id, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(BASE_URL_FMT.format(experiment_id=experiment_id), json=payload, headers=headers)


def _create_experiment(app):
    with app.app_context():
        exp = Experiment(
            title="Starting Lab",
            description="Start experiment flow",
            difficulty_level=2,
            simulation_config={"reactions": [], "hazard_rules": []},
        )
        db.session.add(exp)
        db.session.commit()
        return exp.id


def test_simulation_experiments_start_teacher_success(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token
    exp_id = _create_experiment(app)

    response = _post_start(
        client,
        exp_id,
        {"mode": "practice"},
        token=teacher_jwt,
    )

    assert response.status_code == 201
    body = response.get_json()
    assert "attempt_id" in body

    with app.app_context():
        attempt = db.session.get(ExperimentAttempt, body["attempt_id"])
        assert attempt is not None
        assert attempt.student_id == teacher_id
        assert attempt.experiment_id == exp_id
        assert attempt.mode == "practice"
        assert attempt.actions_log == []


def test_simulation_experiments_start_student_success(client, app, student_token):
    student_jwt, student_id = student_token
    exp_id = _create_experiment(app)

    response = _post_start(
        client,
        exp_id,
        {"mode": "demo"},
        token=student_jwt,
    )

    assert response.status_code == 201
    body = response.get_json()
    assert "attempt_id" in body

    with app.app_context():
        attempt = db.session.get(ExperimentAttempt, body["attempt_id"])
        assert attempt.student_id == student_id
        assert attempt.experiment_id == exp_id
        assert attempt.mode == "demo"


def test_simulation_experiments_start_unauthorized_role_returns_403(client, app, parent_token):
    parent_jwt, _ = parent_token
    exp_id = _create_experiment(app)

    response = _post_start(client, exp_id, {"mode": "practice"}, token=parent_jwt)

    assert response.status_code == 403
    assert "Unauthorized" in response.get_json().get("message", "")


def test_simulation_experiments_start_missing_mode_returns_400(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    exp_id = _create_experiment(app)

    with pytest.raises(ValidationError) as exc_info:
        _post_start(client, exp_id, {}, token=teacher_jwt)

    assert "mode" in exc_info.value.messages


def test_simulation_experiments_start_invalid_mode_returns_400(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    exp_id = _create_experiment(app)

    with pytest.raises(ValidationError) as exc_info:
        _post_start(client, exp_id, {"mode": "invalid"}, token=teacher_jwt)

    assert "mode" in exc_info.value.messages


def test_simulation_experiments_start_experiment_not_found_returns_404(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _post_start(client, 999999, {"mode": "practice"}, token=teacher_jwt)

    assert response.status_code == 404
    assert "Experiment not found" in response.get_json().get("message", "")


def test_simulation_experiments_start_unauthenticated_returns_401(client):
    response = _post_start(client, 1, {"mode": "practice"}, token=None)

    assert response.status_code == 401
