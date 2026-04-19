from models import Chemical, Experiment, ExperimentAttempt, Reaction
from extensions import db


def _auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


def _create_experiment(app, *, title="Regression Lab", difficulty_level=2):
    with app.app_context():
        experiment = Experiment(
            title=title,
            description=f"{title} description",
            difficulty_level=difficulty_level,
            simulation_config={
                "reactions": [
                    {
                        "chemicals": [1, 2],
                        "result": {"message": "Neutralization"},
                        "marks": 5,
                    }
                ],
                "hazard_rules": [
                    {
                        "chemicals": [7, 8],
                        "effect": "Fumes",
                        "penalty": 3,
                    }
                ],
                "max_score": 100,
                "negative_mark_per_wrong": 10,
            },
        )
        db.session.add(experiment)
        db.session.commit()
        return experiment.id


def _create_attempt(app, *, student_id, experiment_id, mode="practice"):
    with app.app_context():
        attempt = ExperimentAttempt(
            student_id=student_id,
            experiment_id=experiment_id,
            mode=mode,
            actions_log=[],
        )
        db.session.add(attempt)
        db.session.commit()
        return attempt.id


def _create_chemical(app, *, slug, name, chemical_type="acid", formula="HCl"):
    with app.app_context():
        chemical = Chemical(
            slug=slug,
            name=name,
            chemical_type=chemical_type,
            formula=formula,
            state="liquid",
            ph_value=1.0,
        )
        db.session.add(chemical)
        db.session.commit()
        return chemical.id


def _create_reaction(app, *, reactant_slugs, description):
    with app.app_context():
        reaction = Reaction(
            reactant_slugs=reactant_slugs,
            description=description,
        )
        db.session.add(reaction)
        db.session.commit()
        return reaction.id


def test_simulation_regression_flow(client, app, teacher_token, student_token):
    teacher_jwt, teacher_id = teacher_token
    student_jwt, student_id = student_token

    exp_id = _create_experiment(app, title="Regression Flow Lab")

    create_experiment_res = client.post(
        "/api/simulation/experiments",
        json={
            "title": "Teacher Created Lab",
            "description": "Regression create experiment",
            "difficulty_level": 2,
            "simulation_config": {"reactions": [], "hazard_rules": []},
        },
        headers=_auth_headers(teacher_jwt),
    )
    assert create_experiment_res.status_code == 201

    experiments_res = client.get(
        "/api/simulation/experiments/all",
        headers=_auth_headers(student_jwt),
    )
    assert experiments_res.status_code == 200
    assert experiments_res.get_json()["experiments"]

    start_res = client.post(
        f"/api/simulation/experiments/{exp_id}/start",
        json={"mode": "practice"},
        headers=_auth_headers(student_jwt),
    )
    assert start_res.status_code == 201
    attempt_id = start_res.get_json()["attempt_id"]

    mix_res = client.post(
        f"/api/simulation/attempts/{attempt_id}/mix",
        json={"chemical_ids": [1, 2]},
        headers=_auth_headers(student_jwt),
    )
    assert mix_res.status_code == 200

    submit_res = client.post(
        f"/api/simulation/attempts/{attempt_id}/submit",
        headers=_auth_headers(student_jwt),
    )
    assert submit_res.status_code == 200

    chemical_id = _create_chemical(app, slug="reg-hcl", name="Regression HCl")

    chemicals_all_res = client.get(
        "/api/simulation/chemicals/all",
        headers=_auth_headers(teacher_jwt),
    )
    assert chemicals_all_res.status_code == 200

    delete_chemical_res = client.delete(
        f"/api/simulation/chemicals/{chemical_id}",
        headers=_auth_headers(teacher_jwt),
    )
    assert delete_chemical_res.status_code == 200

    reaction_id = _create_reaction(app, reactant_slugs="hcl+naoh", description="Neutralization")

    reactions_all_res = client.get(
        "/api/simulation/reactions/all",
        headers=_auth_headers(student_jwt),
    )
    assert reactions_all_res.status_code == 200

    delete_reaction_res = client.delete(
        f"/api/simulation/reactions/{reaction_id}",
        headers=_auth_headers(teacher_jwt),
    )
    assert delete_reaction_res.status_code == 200

    with app.app_context():
        attempt = db.session.get(ExperimentAttempt, attempt_id)
        assert attempt is not None
        assert attempt.student_id == student_id
        assert attempt.experiment_id == exp_id
