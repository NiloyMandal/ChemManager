from extensions import db
from models.user import User

BASE_URL = "/api/profile/picture"

# 1x1 transparent PNG data URL
VALID_PICTURE_DATA_URL = (
    "data:image/png;base64,"
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAoMBgQfYh0QAAAAASUVORK5CYII="
)


def _post_profile_picture(client, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(BASE_URL, json=payload, headers=headers)


def _get_user(app, user_id):
    with app.app_context():
        return db.session.get(User, user_id)


def test_profile_picture_post_teacher_upload_success(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token

    response = _post_profile_picture(
        client,
        {"picture": VALID_PICTURE_DATA_URL},
        token=teacher_jwt,
    )

    assert response.status_code == 200
    assert response.get_json()["message"] == "Picture uploaded successfully"

    user = _get_user(app, teacher_id)
    assert user.profile_picture_url == VALID_PICTURE_DATA_URL


def test_profile_picture_post_invalid_data_url_rejected(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token

    response = _post_profile_picture(
        client,
        {"picture": "not-a-data-url"},
        token=teacher_jwt,
    )

    assert response.status_code == 400

    user = _get_user(app, teacher_id)
    assert user.profile_picture_url is None
