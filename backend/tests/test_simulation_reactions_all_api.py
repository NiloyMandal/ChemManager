from models import Reaction
from extensions import db

BASE_URL = "/api/simulation/reactions/all"


def _get_reactions(client, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(BASE_URL, headers=headers)


def _create_reaction(app, *, reactant_slugs, description, equation=None):
    with app.app_context():
        reaction = Reaction(
            reactant_slugs=reactant_slugs,
            description=description,
            equation=equation,
        )
        db.session.add(reaction)
        db.session.commit()
        return reaction.id


def test_simulation_reactions_all_teacher_can_list_sorted(client, app, teacher_token):
    teacher_jwt, _ = teacher_token

    _create_reaction(app, reactant_slugs="zinc+hcl", description="Zinc reaction")
    _create_reaction(app, reactant_slugs="hcl+naoh", description="Neutralization")

    response = _get_reactions(client, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert [item["reactant_slugs"] for item in body["reactions"]] == ["hcl+naoh", "zinc+hcl"]


def test_simulation_reactions_all_student_can_list(client, app, student_token):
    student_jwt, _ = student_token

    _create_reaction(app, reactant_slugs="acid+base", description="Student visible")

    response = _get_reactions(client, token=student_jwt)

    assert response.status_code == 200
    assert len(response.get_json()["reactions"]) == 1


def test_simulation_reactions_all_returns_empty_list_when_no_rows(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_reactions(client, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json()["reactions"] == []


def test_simulation_reactions_all_unauthenticated_returns_401(client):
    response = _get_reactions(client)

    assert response.status_code == 401
