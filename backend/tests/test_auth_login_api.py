import json

from werkzeug.security import generate_password_hash

from extensions import db
from models import Role, User

BASE_URL = "/api/auth/login"
COMMON_HEADERS = {"Content-Type": "application/json"}


def _post_login(client, payload):
    return client.post(BASE_URL, data=json.dumps(payload), headers=COMMON_HEADERS)


def _seed_user(app, email, password, role_name="teacher"):
    with app.app_context():
        role = Role.query.filter_by(name=role_name).first()
        user = User(
            name="Seeded User",
            email=email,
            password_hash=generate_password_hash(password),
            role=role,
        )
        db.session.add(user)
        db.session.commit()


def test_auth_login_valid_input(client, app):
    _seed_user(app, "loginok@test.com", "CorrectPass", "teacher")

    response = _post_login(client, {
        "email": "loginok@test.com",
        "password": "CorrectPass",
    })

    assert response.status_code == 200
    body = response.get_json()
    assert "token" in body
    assert body["email"] == "loginok@test.com"
    assert body["role"] == "teacher"
    assert "id" in body
    assert "name" in body

def test_auth_login_wrong_password(client, app):
    _seed_user(app, "wrongpw@test.com", "RealPassword", "teacher")

    response = _post_login(client, {
        "email": "wrongpw@test.com",
        "password": "WrongPassword",
    })

    assert response.status_code == 401
    body = response.get_json()
    assert body["message"] == "Invalid email or password"


def test_auth_login_nonexistent_user(client):
    response = _post_login(client, {
        "email": "nobody@study.com",
        "password": "whatever",
    })

    assert response.status_code == 401
    body = response.get_json()
    assert body["message"] == "Invalid email or password"
