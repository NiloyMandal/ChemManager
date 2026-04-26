import pytest
from marshmallow import ValidationError

from models import Reaction
from extensions import db

BASE_URL_FMT = "/api/simulation/reactions/{reaction_id}"


def _put_reaction(client, reaction_id, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.put(BASE_URL_FMT.format(reaction_id=reaction_id), json=payload, headers=headers)


def _create_reaction(app, *, reactant_slugs="hcl+naoh", description="Neutralization", equation=None):
    with app.app_context():
        reaction = Reaction(
            reactant_slugs=reactant_slugs,
            description=description,
            equation=equation,
        )
        db.session.add(reaction)
        db.session.commit()
        return reaction.id


def test_simulation_reactions_update_teacher_success(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    reaction_id = _create_reaction(app, equation="HCl + NaOH -> NaCl + H2O")

    payload = {
        "equation": "HCl + NaOH -> NaCl + H2O + heat",
        "description": "Updated neutralization",
        "result_hex": "#f8fafc",
        "bubbles": False,
    }

    response = _put_reaction(client, reaction_id, payload, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json()["message"] == "Reaction updated"

    with app.app_context():
        reaction = db.session.get(Reaction, reaction_id)
        assert reaction is not None
        assert reaction.description == "Updated neutralization"
        assert reaction.equation == "HCl + NaOH -> NaCl + H2O + heat"
        assert reaction.result_hex == "#f8fafc"


def test_simulation_reactions_update_partial_fields_success(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    reaction_id = _create_reaction(app, reactant_slugs="acid+base", description="Base description")

    response = _put_reaction(client, reaction_id, {"description": "Partial update"}, token=teacher_jwt)

    assert response.status_code == 200

    with app.app_context():
        reaction = db.session.get(Reaction, reaction_id)
        assert reaction is not None
        assert reaction.reactant_slugs == "acid+base"
        assert reaction.description == "Partial update"


def test_simulation_reactions_update_reactant_slugs_rejected(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    reaction_id = _create_reaction(app)

    response = _put_reaction(client, reaction_id, {"reactant_slugs": ["new", "set"]}, token=teacher_jwt)

    assert response.status_code == 400
    assert "Reactant slugs cannot be updated" in response.get_json().get("message", "")


def test_simulation_reactions_update_non_teacher_forbidden(client, app, student_token):
    student_jwt, _ = student_token
    reaction_id = _create_reaction(app, reactant_slugs="x+y", description="Forbidden")

    response = _put_reaction(client, reaction_id, {"description": "Should fail"}, token=student_jwt)

    assert response.status_code == 403
    assert "Only teacher allowed" in response.get_json().get("message", "")


def test_simulation_reactions_update_missing_returns_404(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _put_reaction(client, 999999, {"description": "Missing"}, token=teacher_jwt)

    assert response.status_code == 404
    assert "Reaction not found" in response.get_json().get("message", "")


def test_simulation_reactions_update_invalid_precipitate_raises_validation_error(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    reaction_id = _create_reaction(app)

    with pytest.raises(ValidationError) as exc_info:
        _put_reaction(client, reaction_id, {"precipitate": "purple"}, token=teacher_jwt)

    assert "precipitate" in exc_info.value.messages


def test_simulation_reactions_update_unauthenticated_returns_401(client, app):
    reaction_id = _create_reaction(app)

    response = _put_reaction(client, reaction_id, {"description": "No auth"})

    assert response.status_code == 401
