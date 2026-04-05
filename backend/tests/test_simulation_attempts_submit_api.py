from models import Experiment, ExperimentAttempt
from extensions import db

BASE_URL_FMT = "/api/simulation/attempts/{attempt_id}/submit"


def _post_submit(client, attempt_id, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(BASE_URL_FMT.format(attempt_id=attempt_id), headers=headers)


def _create_experiment(app, simulation_config):
    with app.app_context():
        exp = Experiment(
            title="Scoring Lab",
            description="Submit experiment scoring checks",
            difficulty_level=3,
            simulation_config=simulation_config,
        )
        db.session.add(exp)
        db.session.commit()
        return exp.id




def _create_attempt(
    app,
    *,
    student_id,
    experiment_id,
    mode="practice",
    is_submitted=False,
    actions_log=None,
):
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


def test_simulation_submit_success_calculates_score(client, app, student_token):
    student_jwt, student_id = student_token

    exp_id = _create_experiment(
        app,
        {
            "max_score": 50,
            "negative_mark_per_wrong": 2,
        },
    )
    attempt_id = _create_attempt(
        app,
        student_id=student_id,
        experiment_id=exp_id,
        mode="practice",
        actions_log=[
            {"marks_awarded": 7, "penalty": 1},
            {"marks_awarded": 0, "penalty": 0},
            {"marks_awarded": 3, "penalty": 0},
        ],
    )

    response = _post_submit(client, attempt_id, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["final_score"] == 7

    with app.app_context():
        attempt = db.session.get(ExperimentAttempt, attempt_id)
        assert attempt.is_submitted is True
        assert attempt.is_graded is True
        assert attempt.score == 7
        assert attempt.max_score == 50
        assert attempt.submitted_at is not None
        assert attempt.result_summary == "Experiment evaluated."


def test_simulation_submit_demo_mode_returns_null_score(client, app, student_token):
    student_jwt, student_id = student_token

    exp_id = _create_experiment(
        app,
        {
            "max_score": 100,
            "negative_mark_per_wrong": 10,
        },
    )
    attempt_id = _create_attempt(
        app,
        student_id=student_id,
        experiment_id=exp_id,
        mode="demo",
        actions_log=[{"marks_awarded": 10, "penalty": 0}],
    )

    response = _post_submit(client, attempt_id, token=student_jwt)

    assert response.status_code == 200
    assert response.get_json()["final_score"] is None

    with app.app_context():
        attempt = db.session.get(ExperimentAttempt, attempt_id)
        assert attempt.score is None
        assert attempt.is_graded is False
        assert attempt.is_submitted is True


def test_simulation_submit_attempt_not_found_returns_404(client, student_token):
    student_jwt, _ = student_token

    response = _post_submit(client, 999999, token=student_jwt)

    assert response.status_code == 404
    assert "Attempt not found" in response.get_json().get("message", "")


def test_simulation_submit_unauthorized_user_returns_403(client, app, student_token, teacher_token):
    student_jwt, student_id = student_token
    teacher_jwt, _ = teacher_token

    exp_id = _create_experiment(app, {"max_score": 100})
    attempt_id = _create_attempt(app, student_id=student_id, experiment_id=exp_id)

    response = _post_submit(client, attempt_id, token=teacher_jwt)

    assert response.status_code == 403
    assert "Unauthorized" in response.get_json().get("message", "")


def test_simulation_submit_already_submitted_returns_400(client, app, student_token):
    student_jwt, student_id = student_token

    exp_id = _create_experiment(app, {"max_score": 100})
    attempt_id = _create_attempt(
        app,
        student_id=student_id,
        experiment_id=exp_id,
        is_submitted=True,
    )

    response = _post_submit(client, attempt_id, token=student_jwt)

    assert response.status_code == 400
    assert "Already submitted" in response.get_json().get("message", "")


def test_simulation_submit_unauthenticated_returns_401(client):
    response = _post_submit(client, 1, token=None)

    assert response.status_code == 401
