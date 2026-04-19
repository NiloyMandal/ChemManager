import pytest
from marshmallow import ValidationError

from models import Reaction
from extensions import db

BASE_URL = "/api/simulation/reactions"


def _post_reaction(client, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(BASE_URL, json=payload, headers=headers)


def _reaction_payload(**overrides):
    payload = {
        "reactant_slugs": ["hcl", "naoh"],
        "equation": "HCl + NaOH -> NaCl + H2O",
        "description": "Neutralization reaction",
        "result_color": "clear",
        "result_hex": "#ffffff",
        "bubbles": False,
        "precipitate": None,
        "heat": 5,
        "ph_change": 7.0,
        "consumes_solids": False,
        "safety_warning": "Wear gloves",
    }
    payload.update(overrides)
    return payload


def test_simulation_reactions_create_teacher_success(client, app, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _post_reaction(client, _reaction_payload(), token=teacher_jwt)

    assert response.status_code == 201
    assert response.get_json()["message"] == "Reaction created"

    with app.app_context():
        reaction = Reaction.query.filter_by(reactant_slugs="hcl+naoh").first()
        assert reaction is not None
        assert reaction.description == "Neutralization reaction"
        assert reaction.equation == "HCl + NaOH -> NaCl + H2O"


def test_simulation_reactions_create_non_teacher_forbidden(client, student_token):
    student_jwt, _ = student_token

    response = _post_reaction(client, _reaction_payload(), token=student_jwt)

    assert response.status_code == 403
    assert "Only teacher allowed" in response.get_json().get("message", "")


def test_simulation_reactions_create_duplicate_reactants_returns_400(client, app, teacher_token):
    teacher_jwt, _ = teacher_token

    with app.app_context():
        db.session.add(
            Reaction(
                reactant_slugs="hcl+naoh",
                description="Existing reaction",
            )
        )
        db.session.commit()

    response = _post_reaction(client, _reaction_payload(), token=teacher_jwt)

    assert response.status_code == 400
    assert "already exists" in response.get_json().get("message", "")


def test_simulation_reactions_create_missing_required_field_raises_validation_error(client, teacher_token):
    teacher_jwt, _ = teacher_token

    payload = _reaction_payload()
    payload.pop("description")

    with pytest.raises(ValidationError) as exc_info:
        _post_reaction(client, payload, token=teacher_jwt)

    assert "description" in exc_info.value.messages


def test_simulation_reactions_create_invalid_precipitate_raises_validation_error(client, teacher_token):
    teacher_jwt, _ = teacher_token

    with pytest.raises(ValidationError) as exc_info:
        _post_reaction(
            client,
            _reaction_payload(precipitate="purple"),
            token=teacher_jwt,
        )

    assert "precipitate" in exc_info.value.messages


def test_simulation_reactions_create_unauthenticated_returns_401(client):
    response = _post_reaction(client, _reaction_payload(), token=None)

    assert response.status_code == 401
