from extensions import db
from models.model3d import Model3D

BASE_URL = "/api/models"


def _delete_model(client, model_id, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.delete(f"{BASE_URL}/{model_id}", headers=headers)


def _create_model(app, *, name, uploaded_by=None):
    with app.app_context():
        model = Model3D(name=name, uploaded_by=uploaded_by)
        db.session.add(model)
        db.session.commit()
        return model.id


def _model_exists(app, model_id):
    with app.app_context():
        return db.session.get(Model3D, model_id) is not None


def test_models_delete_teacher_success(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token
    model_id = _create_model(app, name="Delete Me", uploaded_by=teacher_id)

    response = _delete_model(client, model_id, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json()["message"] == "Model deleted"
    assert not _model_exists(app, model_id)


def test_models_delete_nonexistent_returns_404(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _delete_model(client, 99999, token=teacher_jwt)

    assert response.status_code == 404


def test_models_delete_student_forbidden(client, app, student_token):
    student_jwt, _ = student_token
    model_id = _create_model(app, name="Student Cannot Delete")

    response = _delete_model(client, model_id, token=student_jwt)

    assert response.status_code == 403
    assert _model_exists(app, model_id)


def test_models_delete_parent_forbidden(client, app, parent_token):
    parent_jwt, _ = parent_token
    model_id = _create_model(app, name="Parent Cannot Delete")

    response = _delete_model(client, model_id, token=parent_jwt)

    assert response.status_code == 403
    assert _model_exists(app, model_id)


def test_models_delete_unauthenticated_returns_401(client, app):
    model_id = _create_model(app, name="No Token Delete")

    response = _delete_model(client, model_id, token=None)

    assert response.status_code == 401
    assert _model_exists(app, model_id)
