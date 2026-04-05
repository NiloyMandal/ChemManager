import pytest
from marshmallow import ValidationError
from werkzeug.security import check_password_hash

from extensions import db
from models.user import User

BASE_URL = "/api/profile/password"


def _post_change_password(client, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(BASE_URL, json=payload, headers=headers)


def _get_user(app, user_id):
    with app.app_context():
        return db.session.get(User, user_id)


def _delete_user(app, user_id):
    with app.app_context():
        user = db.session.get(User, user_id)
        if user:
            db.session.delete(user)
            db.session.commit()


def test_profile_password_teacher_successfully_changes_password(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token

    response = _post_change_password(
        client,
        {
            "current_password": "TeacherPass123",
            "new_password": "NewTeacherPass456",
        },
        token=teacher_jwt,
    )

    assert response.status_code == 200
    assert response.get_json()["message"] == "Password changed successfully"

    user = _get_user(app, teacher_id)
    assert check_password_hash(user.password_hash, "NewTeacherPass456")
    assert not check_password_hash(user.password_hash, "TeacherPass123")


def test_profile_password_student_successfully_changes_password(client, app, student_token):
    student_jwt, student_id = student_token

    response = _post_change_password(
        client,
        {
            "current_password": "StudentPass123",
            "new_password": "StudentChanged789",
        },
        token=student_jwt,
    )

    assert response.status_code == 200

    user = _get_user(app, student_id)
    assert check_password_hash(user.password_hash, "StudentChanged789")


def test_profile_password_wrong_current_password_returns_401(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token

    response = _post_change_password(
        client,
        {
            "current_password": "WrongPassword",
            "new_password": "NewTeacherPass456",
        },
        token=teacher_jwt,
    )

    assert response.status_code == 401

    user = _get_user(app, teacher_id)
    assert check_password_hash(user.password_hash, "TeacherPass123")


def test_profile_password_unauthenticated_returns_401(client):
    response = _post_change_password(
        client,
        {
            "current_password": "anything",
            "new_password": "NewPass123",
        },
        token=None,
    )

    assert response.status_code == 401


def test_profile_password_user_not_found_returns_404(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token
    _delete_user(app, teacher_id)

    response = _post_change_password(
        client,
        {
            "current_password": "TeacherPass123",
            "new_password": "NewTeacherPass456",
        },
        token=teacher_jwt,
    )

    assert response.status_code == 404


def test_profile_password_short_new_password_raises_validation_error(client, teacher_token):
    teacher_jwt, _ = teacher_token

    with pytest.raises(ValidationError):
        _post_change_password(
            client,
            {
                "current_password": "TeacherPass123",
                "new_password": "123",
            },
            token=teacher_jwt,
        )


def test_profile_password_missing_current_password_raises_validation_error(client, teacher_token):
    teacher_jwt, _ = teacher_token

    with pytest.raises(ValidationError):
        _post_change_password(
            client,
            {
                "new_password": "NewTeacherPass456",
            },
            token=teacher_jwt,
        )


def test_profile_password_empty_current_password_raises_validation_error(client, teacher_token):
    teacher_jwt, _ = teacher_token

    with pytest.raises(ValidationError):
        _post_change_password(
            client,
            {
                "current_password": "",
                "new_password": "NewTeacherPass456",
            },
            token=teacher_jwt,
        )
