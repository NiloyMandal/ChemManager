from extensions import db
from models.user import User

BASE_URL = "/api/profile/picture"


def _delete_profile_picture(client, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.delete(BASE_URL, headers=headers)


def _get_user(app, user_id):
    with app.app_context():
        return db.session.get(User, user_id)


def test_profile_picture_delete_success(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token

    with app.app_context():
        user = db.session.get(User, teacher_id)
        user.profile_picture_url = "data:image/png;base64,abc123"
        db.session.commit()

    response = _delete_profile_picture(client, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json()["message"] == "Picture deleted successfully"

    user = _get_user(app, teacher_id)
    assert user.profile_picture_url is None

