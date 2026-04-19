from extensions import db
from models.user import User

BASE_URL = "/api/profile/"


def _get_profile(client, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(BASE_URL, headers=headers)


def _get_user(app, user_id):
    with app.app_context():
        return db.session.get(User, user_id)


def _delete_user(app, user_id):
    with app.app_context():
        user = db.session.get(User, user_id)
        if user:
            db.session.delete(user)
            db.session.commit()


def test_profile_get_teacher_profile_success(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token

    response = _get_profile(client, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()

    assert body["id"] == teacher_id
    assert "name" in body
    assert "email" in body
    assert "role" in body
    assert "created_at" in body


def test_profile_get_student_profile_success(client, app, student_token):
    student_jwt, student_id = student_token

    response = _get_profile(client, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()

    assert body["id"] == student_id
    assert body["class_name"] == "JEE Advanced Batch 1"


def test_profile_get_parent_profile_success(client, app, parent_token):
    parent_jwt, parent_id = parent_token

    response = _get_profile(client, token=parent_jwt)

    assert response.status_code == 200
    body = response.get_json()

    assert body["id"] == parent_id
    assert body["class_name"] is None


def test_profile_get_returns_latest_profile_fields(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token

    with app.app_context():
        user = db.session.get(User, teacher_id)
        user.bio = "Chemistry faculty"
        user.phone = "9876501234"
        user.roll_number = "TCH-1001"
        user.profile_picture_url = "https://example.com/avatar.png"
        db.session.commit()

    response = _get_profile(client, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()

    assert body["bio"] == "Chemistry faculty"
    assert body["phone"] == "9876501234"
    assert body["roll_number"] == "TCH-1001"
    assert body["profile_picture_url"] == "https://example.com/avatar.png"


def test_profile_get_unauthenticated_returns_401(client):
    response = _get_profile(client, token=None)

    assert response.status_code == 401


def test_profile_get_user_not_found_returns_404(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token
    _delete_user(app, teacher_id)

    response = _get_profile(client, token=teacher_jwt)

    assert response.status_code == 404


def test_profile_get_response_identity_matches_token_user(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token

    db_user = _get_user(app, teacher_id)
    response = _get_profile(client, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()

    assert body["id"] == db_user.id
    assert body["email"] == db_user.email
    assert body["name"] == db_user.name
