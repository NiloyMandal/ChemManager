import pytest
from marshmallow import ValidationError

from models import Chemical
from extensions import db

BASE_URL = "/api/simulation/chemicals"


def _post_chemical(client, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(BASE_URL, json=payload, headers=headers)


def _chemical_payload(**overrides):
    payload = {
        "slug": "hcl",
        "name": "Hydrochloric Acid",
        "chemical_type": "acid",
        "color": "red",
        "hex_color": "#ef4444",
        "formula": "HCl",
        "state": "liquid",
        "ph_value": 1.5,
    }
    payload.update(overrides)
    return payload


def test_simulation_chemicals_create_teacher_success(client, app, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _post_chemical(client, _chemical_payload(), token=teacher_jwt)

    assert response.status_code == 201
    assert response.get_json()["message"] == "Chemical created"

    with app.app_context():
        chemical = Chemical.query.filter_by(slug="hcl").first()
        assert chemical is not None
        assert chemical.name == "Hydrochloric Acid"
        assert chemical.chemical_type == "acid"
        assert chemical.formula == "HCl"
        assert chemical.state == "liquid"


def test_simulation_chemicals_create_non_teacher_forbidden(client, student_token):
    student_jwt, _ = student_token

    response = _post_chemical(client, _chemical_payload(slug="naoh"), token=student_jwt)

    assert response.status_code == 403
    assert "Only teacher allowed" in response.get_json().get("message", "")


def test_simulation_chemicals_create_duplicate_slug_returns_400(client, app, teacher_token):
    teacher_jwt, _ = teacher_token

    with app.app_context():
        db.session.add(
            Chemical(
                slug="hcl",
                name="Hydrochloric Acid",
                chemical_type="acid",
                formula="HCl",
                state="liquid",
                ph_value=1.0,
            )
        )
        db.session.commit()

    response = _post_chemical(client, _chemical_payload(), token=teacher_jwt)

    assert response.status_code == 400
    assert "already exists" in response.get_json().get("message", "")


def test_simulation_chemicals_create_invalid_type_returns_400(client, teacher_token):
    teacher_jwt, _ = teacher_token

    with pytest.raises(ValidationError) as exc_info:
        _post_chemical(
            client,
            _chemical_payload(slug="bad-type", chemical_type="gas"),
            token=teacher_jwt,
        )

    assert "chemical_type" in exc_info.value.messages


def test_simulation_chemicals_create_missing_required_field_returns_400(client, teacher_token):
    teacher_jwt, _ = teacher_token

    payload = _chemical_payload()
    payload.pop("slug")

    with pytest.raises(ValidationError) as exc_info:
        _post_chemical(client, payload, token=teacher_jwt)

    assert "slug" in exc_info.value.messages


def test_simulation_chemicals_create_unauthenticated_returns_401(client):
    response = _post_chemical(client, _chemical_payload(slug="anon"), token=None)

    assert response.status_code == 401
