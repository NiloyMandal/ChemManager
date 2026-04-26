import pytest
from marshmallow import ValidationError

from extensions import db
from models.model3d import Model3D

BASE_URL = "/api/models"


def _put_model(client, model_id, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.put(f"{BASE_URL}/{model_id}", json=payload, headers=headers)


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


def _get_model(app, model_id):
    with app.app_context():
        return db.session.get(Model3D, model_id)


def test_models_put_teacher_can_update_model(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    model_id = _create_model(app, name="Water", model_type="molecule", formula="H2O")

    payload = {
        "name": "Water Molecule",
        "model_type": "reaction",
        "description": "Updated description",
        "formula": "H2O",
    }

    response = _put_model(client, model_id, payload, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json()["message"] == "Model updated"

    model = _get_model(app, model_id)
    assert model is not None
    assert model.name == "Water Molecule"
    assert model.model_type == "reaction"
    assert model.description == "Updated description"


def test_models_put_teacher_can_update_atoms_and_bonds(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    model_id = _create_model(app, name="Methane")

    payload = {
        "atoms_data": [{"elem": "C", "pos": [0, 0, 0]}, {"elem": "H", "pos": [1, 0, 0]}],
        "bonds_data": [[0, 1]],
    }

    response = _put_model(client, model_id, payload, token=teacher_jwt)

    assert response.status_code == 200

    model = _get_model(app, model_id)
    assert model is not None
    assert model.atoms_data == [{"elem": "C", "pos": [0, 0, 0]}, {"elem": "H", "pos": [1, 0, 0]}]
    assert model.bonds_data == [[0, 1]]


def test_models_put_student_forbidden(client, app, student_token):
    student_jwt, _ = student_token
    model_id = _create_model(app, name="Student Cannot Edit")

    response = _put_model(client, model_id, {"name": "New Name"}, token=student_jwt)

    assert response.status_code == 403


def test_models_put_parent_forbidden(client, app, parent_token):
    parent_jwt, _ = parent_token
    model_id = _create_model(app, name="Parent Cannot Edit")

    response = _put_model(client, model_id, {"name": "New Name"}, token=parent_jwt)

    assert response.status_code == 403


def test_models_put_missing_model_returns_404(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _put_model(client, 99999, {"name": "Not Found"}, token=teacher_jwt)

    assert response.status_code == 404


def test_models_put_invalid_url_raises_validation_error(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    model_id = _create_model(app, name="Bad URL")

    with pytest.raises(ValidationError):
        _put_model(client, model_id, {"file_url": "not-a-valid-url"}, token=teacher_jwt)


def test_models_put_unauthenticated_returns_401(client, app):
    model_id = _create_model(app, name="No Token")

    response = _put_model(client, model_id, {"name": "No Auth"}, token=None)

    assert response.status_code == 401
