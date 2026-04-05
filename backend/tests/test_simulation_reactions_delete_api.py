from models import Reaction
from extensions import db

BASE_URL_FMT = "/api/simulation/reactions/{reaction_id}"


def _delete_reaction(client, reaction_id, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.delete(BASE_URL_FMT.format(reaction_id=reaction_id), headers=headers)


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


def test_simulation_reactions_delete_teacher_success(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    reaction_id = _create_reaction(
        app,
        reactant_slugs="hcl+naoh",
        description="Neutralization",
        equation="HCl + NaOH -> NaCl + H2O",
    )

    response = _delete_reaction(client, reaction_id, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json()["message"] == "Reaction deleted"

    with app.app_context():
        reaction = db.session.get(Reaction, reaction_id)
        assert reaction is None


def test_simulation_reactions_delete_non_teacher_forbidden(client, app, student_token):
    student_jwt, _ = student_token
    reaction_id = _create_reaction(
        app,
        reactant_slugs="acid+base",
        description="Student cannot delete",
    )

    response = _delete_reaction(client, reaction_id, token=student_jwt)

    assert response.status_code == 403
    assert "Only teacher allowed" in response.get_json().get("message", "")


def test_simulation_reactions_delete_missing_returns_404(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _delete_reaction(client, 999999, token=teacher_jwt)

    assert response.status_code == 404
    assert "Reaction not found" in response.get_json().get("message", "")


def test_simulation_reactions_delete_unauthenticated_returns_401(client):
    response = _delete_reaction(client, 1, token=None)

    assert response.status_code == 401
