import pytest
from marshmallow import ValidationError

from models import Experiment, ExperimentAttempt
from extensions import db

BASE_URL_FMT = "/api/simulation/attempts/{attempt_id}/mix"


def _post_mix(client, attempt_id, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(BASE_URL_FMT.format(attempt_id=attempt_id), json=payload, headers=headers)


def _create_experiment(app, simulation_config):
    with app.app_context():
        exp = Experiment(
            title="Acid Base Lab",
            description="Mix chemicals in virtual lab",
            difficulty_level=2,
            simulation_config=simulation_config,
        )
        db.session.add(exp)
        db.session.commit()
        return exp.id


def _create_attempt(app, *, student_id, experiment_id, mode="practice", is_submitted=False, actions_log=None):
    with app.app_context():
        attempt = ExperimentAttempt(
            student_id=student_id,
            experiment_id=experiment_id,
            mode=mode,
            is_submitted=is_submitted,
            actions_log=actions_log or [],
        )
        db.session.add(attempt)
        db.session.commit()
        return attempt.id


def test_simulation_mix_success_reaction_match(client, app, student_token):
    student_jwt, student_id = student_token

    exp_id = _create_experiment(
        app,
        {
            "reactions": [
                {
                    "chemicals": [1, 2],
                    "result": {"message": "Neutralization reaction"},
                    "marks": 7,
                }
            ],
            "hazard_rules": [],
        },
    )
    attempt_id = _create_attempt(app, student_id=student_id, experiment_id=exp_id)

    response = _post_mix(
        client,
        attempt_id,
        {"chemical_ids": [2, 1]},
        token=student_jwt,
    )

    assert response.status_code == 200
    body = response.get_json()
    assert body["result"] == {"message": "Neutralization reaction"}
    assert body["marks_awarded"] == 7
    assert body["penalty"] == 0

    with app.app_context():
        attempt = db.session.get(ExperimentAttempt, attempt_id)
        assert len(attempt.actions_log) == 1
        assert attempt.actions_log[0]["chemicals"] == [2, 1]
        assert attempt.actions_log[0]["marks_awarded"] == 7


def test_simulation_mix_hazard_rule_applies_penalty(client, app, student_token):
    student_jwt, student_id = student_token

    exp_id = _create_experiment(
        app,
        {
            "reactions": [],
            "hazard_rules": [
                {"chemicals": [9, 10], "effect": "Toxic fumes", "penalty": 5}
            ],
        },
    )
    attempt_id = _create_attempt(app, student_id=student_id, experiment_id=exp_id)

    response = _post_mix(
        client,
        attempt_id,
        {"chemical_ids": [10, 9]},
        token=student_jwt,
    )

    assert response.status_code == 200
    body = response.get_json()
    assert body["result"] == {"hazard": "Toxic fumes"}
    assert body["marks_awarded"] == 0
    assert body["penalty"] == 5

def test_simulation_mix_attempt_not_found_returns_404(client, student_token):
    student_jwt, _ = student_token

    response = _post_mix(
        client,
        999999,
        {"chemical_ids": [1]},
        token=student_jwt,
    )

    assert response.status_code == 404
    assert "Attempt not found" in response.get_json().get("message", "")


def test_simulation_mix_unauthorized_user_returns_403(client, app, student_token, teacher_token):
    student_jwt, student_id = student_token
    teacher_jwt, _ = teacher_token

    exp_id = _create_experiment(app, {"reactions": [], "hazard_rules": []})
    attempt_id = _create_attempt(app, student_id=student_id, experiment_id=exp_id)

    response = _post_mix(
        client,
        attempt_id,
        {"chemical_ids": [1]},
        token=teacher_jwt,
    )

    assert response.status_code == 403
    assert "Unauthorized" in response.get_json().get("message", "")


def test_simulation_mix_submitted_attempt_returns_400(client, app, student_token):
    student_jwt, student_id = student_token

    exp_id = _create_experiment(app, {"reactions": [], "hazard_rules": []})
    attempt_id = _create_attempt(
        app,
        student_id=student_id,
        experiment_id=exp_id,
        is_submitted=True,
    )

    response = _post_mix(
        client,
        attempt_id,
        {"chemical_ids": [1]},
        token=student_jwt,
    )

    assert response.status_code == 400
    assert "Experiment already submitted" in response.get_json().get("message", "")


def test_simulation_mix_invalid_payload_empty_chemical_ids_returns_400(client, app, student_token):
    student_jwt, student_id = student_token

    exp_id = _create_experiment(app, {"reactions": [], "hazard_rules": []})
    attempt_id = _create_attempt(app, student_id=student_id, experiment_id=exp_id)

    with pytest.raises(ValidationError) as exc_info:
        _post_mix(
            client,
            attempt_id,
            {"chemical_ids": []},
            token=student_jwt,
        )

    assert "chemical_ids" in exc_info.value.messages


def test_simulation_mix_unauthenticated_returns_401(client):
    response = _post_mix(
        client,
        1,
        {"chemical_ids": [1]},
        token=None,
    )

    assert response.status_code == 401