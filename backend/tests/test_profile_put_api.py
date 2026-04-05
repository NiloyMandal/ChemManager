import pytest
from marshmallow import ValidationError

from extensions import db
from models.user import User

BASE_URL = "/api/profile/"


def _put_profile(client, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.put(BASE_URL, json=payload, headers=headers)


def _get_user(app, user_id):
    with app.app_context():
        return db.session.get(User, user_id)


def _delete_user(app, user_id):
    with app.app_context():
        user = db.session.get(User, user_id)
        if user:
            db.session.delete(user)
            db.session.commit()


def test_profile_put_teacher_updates_all_supported_fields(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token

    payload = {
        "name": "Updated Teacher",
        "bio": "Organic chemistry mentor",
        "phone": "9876543210",
    }
    response = _put_profile(client, payload, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json()["message"] == "Profile updated successfully"

    user = _get_user(app, teacher_id)
    assert user.name == "Updated Teacher"
    assert user.bio == "Organic chemistry mentor"
    assert user.phone == "9876543210"


def test_profile_put_student_updates_own_profile_successfully(client, app, student_token):
    student_jwt, student_id = student_token

    payload = {
        "bio": "Preparing for JEE 2026",
        "phone": "1234567890",
    }
    response = _put_profile(client, payload, token=student_jwt)

    assert response.status_code == 200
    assert response.get_json()["message"] == "Profile updated successfully"

    user = _get_user(app, student_id)
    assert user.bio == "Preparing for JEE 2026"
    assert user.phone == "1234567890"


def test_profile_put_partial_update_keeps_other_fields_unchanged(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token

    first_response = _put_profile(
        client,
        {"name": "Original Name", "bio": "Initial bio", "phone": "1112223333"},
        token=teacher_jwt,
    )
    assert first_response.status_code == 200

    response = _put_profile(client, {"bio": "Updated only bio"}, token=teacher_jwt)

    assert response.status_code == 200
    user = _get_user(app, teacher_id)
    assert user.name == "Original Name"
    assert user.bio == "Updated only bio"
    assert user.phone == "1112223333"


def test_profile_put_invalid_name_rejected(client, app, teacher_token):
    teacher_jwt, _ = teacher_token

    with pytest.raises(ValidationError):
        _put_profile(client, {"name": ""}, token=teacher_jwt)


def test_profile_put_parent_updates_own_profile_successfully(client, app, parent_token):
    parent_jwt, parent_id = parent_token

    response = _put_profile(client, {"name": "Updated Parent"}, token=parent_jwt)

    assert response.status_code == 200

    user = _get_user(app, parent_id)
    assert user.name == "Updated Parent"
