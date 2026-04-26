from extensions import db
from models.model3d import Model3D

BASE_URL = "/api/models/all"


def _get_all_models(client, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(BASE_URL, headers=headers)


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


def test_models_all_student_can_view_models(client, app, student_token):
    student_jwt, _ = student_token

    _create_model(app, name="Water")
    _create_model(app, name="Methane")

    response = _get_all_models(client, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert "models" in body
    assert len(body["models"]) == 2
    names = {item["name"] for item in body["models"]}
    assert names == {"Water", "Methane"}


def test_models_all_parent_can_view_models(client, app, parent_token):
    parent_jwt, _ = parent_token

    _create_model(app, name="Benzene")

    response = _get_all_models(client, token=parent_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert len(body["models"]) == 1
    assert body["models"][0]["name"] == "Benzene"


def test_models_all_teacher_can_view_models(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token

    _create_model(
        app,
        name="Ethanol",
        molecule_name="Ethanol",
        model_type="ball-stick",
        file_url="https://example.com/models/ethanol.glb",
        description="Ethanol 3D model",
        formula="C2H6O",
        atoms_data=[{"elem": "C", "pos": [0.0, 0.0, 0.0]}],
        bonds_data=[[0, 1]],
        uploaded_by=teacher_id,
    )

    response = _get_all_models(client, token=teacher_jwt)

    assert response.status_code == 200
    row = response.get_json()["models"][0]
    assert row["name"] == "Ethanol"
    assert row["molecule_name"] == "Ethanol"
    assert row["model_type"] == "ball-stick"
    assert row["file_url"] == "https://example.com/models/ethanol.glb"
    assert row["description"] == "Ethanol 3D model"
    assert row["formula"] == "C2H6O"
    assert row["atoms_data"] == [{"elem": "C", "pos": [0.0, 0.0, 0.0]}]
    assert row["bonds_data"] == [[0, 1]]


def test_models_all_empty_returns_empty_list(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_all_models(client, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json() == {"models": []}


def test_models_all_unauthenticated_returns_401(client):
    response = _get_all_models(client, token=None)

    assert response.status_code == 401
