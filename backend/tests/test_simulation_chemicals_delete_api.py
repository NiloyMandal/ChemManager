from models import Chemical
from extensions import db

BASE_URL_FMT = "/api/simulation/chemicals/{chemical_id}"


def _delete_chemical(client, chemical_id, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.delete(BASE_URL_FMT.format(chemical_id=chemical_id), headers=headers)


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


def test_simulation_chemicals_delete_teacher_success(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    chemical_id = _create_chemical(app, slug="hcl", name="Hydrochloric Acid")

    response = _delete_chemical(client, chemical_id, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json()["message"] == "Chemical deleted"

    with app.app_context():
        chemical = db.session.get(Chemical, chemical_id)
        assert chemical is None


def test_simulation_chemicals_delete_non_teacher_forbidden(client, app, student_token):
    student_jwt, _ = student_token
    chemical_id = _create_chemical(app, slug="naoh", name="Sodium Hydroxide", chemical_type="base", formula="NaOH")

    response = _delete_chemical(client, chemical_id, token=student_jwt)

    assert response.status_code == 403
    assert "Only teacher allowed" in response.get_json().get("message", "")


def test_simulation_chemicals_delete_missing_returns_404(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _delete_chemical(client, 999999, token=teacher_jwt)

    assert response.status_code == 404
    assert "Chemical not found" in response.get_json().get("message", "")


def test_simulation_chemicals_delete_unauthenticated_returns_401(client):
    response = _delete_chemical(client, 1, token=None)

    assert response.status_code == 401
