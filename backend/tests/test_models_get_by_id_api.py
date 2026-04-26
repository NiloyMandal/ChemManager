from extensions import db
from models.model3d import Model3D

BASE_URL = "/api/models"


def _get_model_by_id(client, model_id, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(f"{BASE_URL}/{model_id}", headers=headers)


def _create_model(
    app,
    *,
    name,
    molecule_name=None,
    model_type=None,
    file_url=None,
    description=None,
    formula=None,
    atoms_data=None,
    bonds_data=None,
    uploaded_by=None,
):
    with app.app_context():
        model = Model3D(
            name=name,
            molecule_name=molecule_name,
            model_type=model_type,
            file_url=file_url,
            description=description,
            formula=formula,
            atoms_data=atoms_data,
            bonds_data=bonds_data,
            uploaded_by=uploaded_by,
        )
        db.session.add(model)
        db.session.commit()
        return model.id


def test_models_get_by_id_teacher_success(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token

    model_id = _create_model(
        app,
        name="Ethanol",
        molecule_name="Ethanol",
        model_type="ball-stick",
        file_url="https://example.com/models/ethanol.glb",
        description="Ethanol model",
        formula="C2H6O",
        atoms_data=[{"elem": "C", "pos": [0.0, 0.0, 0.0]}],
        bonds_data=[[0, 1]],
        uploaded_by=teacher_id,
    )

    response = _get_model_by_id(client, model_id, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["id"] == model_id
    assert body["name"] == "Ethanol"
    assert body["molecule_name"] == "Ethanol"
    assert body["model_type"] == "ball-stick"
    assert body["file_url"] == "https://example.com/models/ethanol.glb"
    assert body["description"] == "Ethanol model"
    assert body["formula"] == "C2H6O"
    assert body["atoms_data"] == [{"elem": "C", "pos": [0.0, 0.0, 0.0]}]
    assert body["bonds_data"] == [[0, 1]]


def test_models_get_by_id_student_success(client, app, student_token):
    student_jwt, _ = student_token

    model_id = _create_model(app, name="Water", formula="H2O")

    response = _get_model_by_id(client, model_id, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["id"] == model_id
    assert body["name"] == "Water"
    assert body["formula"] == "H2O"


def test_models_get_by_id_parent_success(client, app, parent_token):
    parent_jwt, _ = parent_token

    model_id = _create_model(app, name="Methane", formula="CH4")

    response = _get_model_by_id(client, model_id, token=parent_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["id"] == model_id
    assert body["name"] == "Methane"
    assert body["formula"] == "CH4"


def test_models_get_by_id_nonexistent_returns_404(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_model_by_id(client, 99999, token=teacher_jwt)

    assert response.status_code == 404


def test_models_get_by_id_unauthenticated_returns_401(client, app):
    model_id = _create_model(app, name="Benzene")

    response = _get_model_by_id(client, model_id, token=None)

    assert response.status_code == 401
