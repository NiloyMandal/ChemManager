import pytest
from marshmallow import ValidationError

from extensions import db
from models.model3d import Model3D

BASE_URL = "/api/models"


def _post_model(client, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(BASE_URL, json=payload, headers=headers)


def _get_model(app, model_id):
    with app.app_context():
        return db.session.get(Model3D, model_id)


def test_models_post_teacher_uploads_minimal_model(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token

    payload = {
        "name": "Water Molecule",
    }
    response = _post_model(client, payload, token=teacher_jwt)

    assert response.status_code == 201
    body = response.get_json()
    assert body["message"] == "3D model uploaded"
    assert isinstance(body["id"], int)

    model = _get_model(app, body["id"])
    assert model is not None
    assert model.name == "Water Molecule"
    assert model.uploaded_by == teacher_id


def test_models_post_teacher_uploads_complete_model_payload(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token

    payload = {
        "name": "Methane",
        "molecule_name": "Methane",
        "model_type": "ball-stick",
        "file_url": "https://example.com/models/methane.glb",
        "description": "Simple methane model",
        "formula": "CH4",
        "atoms_data": [
            {"elem": "C", "pos": [0.0, 0.0, 0.0]},
            {"elem": "H", "pos": [1.0, 0.0, 0.0]},
        ],
        "bonds_data": [[0, 1]],
    }
    response = _post_model(client, payload, token=teacher_jwt)

    assert response.status_code == 201
    body = response.get_json()

    model = _get_model(app, body["id"])
    assert model.name == "Methane"
    assert model.molecule_name == "Methane"
    assert model.model_type == "ball-stick"
    assert model.file_url == "https://example.com/models/methane.glb"
    assert model.description == "Simple methane model"
    assert model.formula == "CH4"
    assert model.atoms_data == [{"elem": "C", "pos": [0.0, 0.0, 0.0]}, {"elem": "H", "pos": [1.0, 0.0, 0.0]}]
    assert model.bonds_data == [[0, 1]]
    assert model.uploaded_by == teacher_id


def test_models_post_missing_name_raises_validation_error(client, teacher_token):
    teacher_jwt, _ = teacher_token

    with pytest.raises(ValidationError):
        _post_model(client, {"formula": "H2O"}, token=teacher_jwt)


def test_models_post_invalid_file_url_raises_validation_error(client, teacher_token):
    teacher_jwt, _ = teacher_token

    payload = {
        "name": "Bad URL Model",
        "file_url": "not-a-valid-url",
    }
    with pytest.raises(ValidationError):
        _post_model(client, payload, token=teacher_jwt)


def test_models_post_student_forbidden(client, student_token):
    student_jwt, _ = student_token

    response = _post_model(client, {"name": "Student Model"}, token=student_jwt)

    assert response.status_code == 403


def test_models_post_parent_forbidden(client, parent_token):
    parent_jwt, _ = parent_token

    response = _post_model(client, {"name": "Parent Model"}, token=parent_jwt)

    assert response.status_code == 403


def test_models_post_unauthenticated_returns_401(client):
    response = _post_model(client, {"name": "No Token Model"}, token=None)

    assert response.status_code == 401
