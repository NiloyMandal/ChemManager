from models import Chemical
from extensions import db

BASE_URL = "/api/simulation/chemicals/all"


def _get_chemicals(client, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(BASE_URL, headers=headers)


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


def test_simulation_chemicals_all_teacher_can_list_sorted(client, app, teacher_token):
    teacher_jwt, _ = teacher_token

    _create_chemical(app, slug="zinc", name="Zinc", chemical_type="metal", formula="Zn")
    _create_chemical(app, slug="acid", name="Acid", chemical_type="acid", formula="HCl")

    response = _get_chemicals(client, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert [item["name"] for item in body["chemicals"]] == ["Acid", "Zinc"]
    assert body["chemicals"][0]["slug"] == "acid"
    assert body["chemicals"][1]["slug"] == "zinc"


def test_simulation_chemicals_all_student_can_list(client, app, student_token):
    student_jwt, _ = student_token

    _create_chemical(app, slug="base", name="Base", chemical_type="base", formula="NaOH")

    response = _get_chemicals(client, token=student_jwt)

    assert response.status_code == 200
    assert len(response.get_json()["chemicals"]) == 1


def test_simulation_chemicals_all_returns_empty_list_when_no_rows(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_chemicals(client, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json()["chemicals"] == []


def test_simulation_chemicals_all_unauthenticated_returns_401(client):
    response = _get_chemicals(client)

    assert response.status_code == 401
