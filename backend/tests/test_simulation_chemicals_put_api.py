import pytest
from marshmallow import ValidationError

from models import Chemical
from extensions import db

BASE_URL_FMT = "/api/simulation/chemicals/{chemical_id}"


def _put_chemical(client, chemical_id, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.put(BASE_URL_FMT.format(chemical_id=chemical_id), json=payload, headers=headers)


def _create_chemical(app, *, slug="hcl", name="Hydrochloric Acid", chemical_type="acid", formula="HCl"):
    with app.app_context():
        chemical = Chemical(
            slug=slug,
            name=name,
            chemical_type=chemical_type,
            formula=formula,
            state="liquid",
            ph_value=1.0,
            color="red",
            hex_color="#ef4444",
        )
        db.session.add(chemical)
        db.session.commit()
        return chemical.id


def test_simulation_chemicals_update_teacher_success(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    chemical_id = _create_chemical(app)

    payload = {
        "name": "Hydrochloric Acid Updated",
        "formula": "HCl(aq)",
        "state": "liquid",
        "ph_value": 0.8,
        "chemical_type": "acid",
    }

    response = _put_chemical(client, chemical_id, payload, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json()["message"] == "Chemical updated"

    with app.app_context():
        chemical = db.session.get(Chemical, chemical_id)
        assert chemical is not None
        assert chemical.name == "Hydrochloric Acid Updated"
        assert chemical.formula == "HCl(aq)"
        assert chemical.ph_value == 0.8


def test_simulation_chemicals_update_partial_fields_success(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    chemical_id = _create_chemical(app, slug="naoh", name="Sodium Hydroxide", chemical_type="base", formula="NaOH")

    response = _put_chemical(client, chemical_id, {"name": "Sodium Hydroxide (Strong Base)"}, token=teacher_jwt)

    assert response.status_code == 200

    with app.app_context():
        chemical = db.session.get(Chemical, chemical_id)
        assert chemical is not None
        assert chemical.name == "Sodium Hydroxide (Strong Base)"
        assert chemical.formula == "NaOH"


def test_simulation_chemicals_update_slug_rejected_existing_record(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    chemical_id = _create_chemical(app)

    response = _put_chemical(client, chemical_id, {"slug": "new-slug"}, token=teacher_jwt)

    assert response.status_code == 400
    assert "Slug cannot be updated" in response.get_json().get("message", "")


def test_simulation_chemicals_update_non_teacher_forbidden(client, app, student_token):
    student_jwt, _ = student_token
    chemical_id = _create_chemical(app, slug="koh", name="Potassium Hydroxide", chemical_type="base", formula="KOH")

    response = _put_chemical(client, chemical_id, {"name": "Should Not Update"}, token=student_jwt)

    assert response.status_code == 403
    assert "Only teacher allowed" in response.get_json().get("message", "")


def test_simulation_chemicals_update_missing_returns_404(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _put_chemical(client, 999999, {"name": "Missing"}, token=teacher_jwt)

    assert response.status_code == 404
    assert "Chemical not found" in response.get_json().get("message", "")


def test_simulation_chemicals_update_invalid_type_returns_400(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    chemical_id = _create_chemical(app)

    with pytest.raises(ValidationError) as exc_info:
        _put_chemical(client, chemical_id, {"chemical_type": "gas"}, token=teacher_jwt)

    assert "chemical_type" in exc_info.value.messages


def test_simulation_chemicals_update_unauthenticated_returns_401(client, app):
    chemical_id = _create_chemical(app)

    response = _put_chemical(client, chemical_id, {"name": "No Auth"})

    assert response.status_code == 401
