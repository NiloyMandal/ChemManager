from models import Experiment
from extensions import db

BASE_URL = "/api/simulation/experiments/all"


def _get_experiments(client, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(BASE_URL, headers=headers)


def _create_experiment(app, *, title, difficulty_level=2):
    with app.app_context():
        experiment = Experiment(
            title=title,
            description=f"{title} description",
            difficulty_level=difficulty_level,
            simulation_config={"reactions": [], "hazard_rules": []},
        )
        db.session.add(experiment)
        db.session.commit()
        return experiment.id


def test_simulation_experiments_all_teacher_can_list_sorted(client, app, teacher_token):
    teacher_jwt, _ = teacher_token

    _create_experiment(app, title="Zeta Lab", difficulty_level=4)
    _create_experiment(app, title="Alpha Lab", difficulty_level=1)

    response = _get_experiments(client, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert [item["title"] for item in body["experiments"]] == ["Zeta Lab", "Alpha Lab"]


def test_simulation_experiments_all_student_can_list(client, app, student_token):
    student_jwt, _ = student_token

    _create_experiment(app, title="Student View Lab")

    response = _get_experiments(client, token=student_jwt)

    assert response.status_code == 200
    assert len(response.get_json()["experiments"]) == 1


def test_simulation_experiments_all_returns_empty_list_when_no_rows(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_experiments(client, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json()["experiments"] == []


def test_simulation_experiments_all_unauthenticated_returns_401(client):
    response = _get_experiments(client)

    assert response.status_code == 401
