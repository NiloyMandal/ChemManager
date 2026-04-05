
import json

from werkzeug.security import generate_password_hash

from extensions import db
from models import Role, User

BASE_URL = "/api/auth/register"
COMMON_HEADERS = {"Content-Type": "application/json"}


def _post_register(client, payload):
    return client.post(BASE_URL, data=json.dumps(payload), headers=COMMON_HEADERS)


def _seed_user(app, email, password, role_name="student"):
    with app.app_context():
        role = Role.query.filter_by(name=role_name).first()
        user = User(
            name="Existing User",
            email=email,
            password_hash=generate_password_hash(password),
            role=role,
            phone="9876543210",
        )
        db.session.add(user)
        db.session.commit()


def test_auth_register_valid_student_input(client):
    response = _post_register(
        client,
        {
            "name": "New Student",
            "email": "newstudent@study.com",
            "password": "securepass",
            "role": "student",
            "phone": "9876543210",
        },
    )

    assert response.status_code == 201
    body = response.get_json()
    assert body["message"] == "Registered Successfully"


def test_auth_register_duplicate_email(client, app):
    _seed_user(app, "dup@test.com", "pass123", "student")

    response = _post_register(
        client,
        {
            "name": "Duplicate",
            "email": "dup@test.com",
            "password": "securepass",
            "role": "student",
            "phone": "9876543210",
        },
    )

    assert response.status_code == 409
    body = response.get_json()
    assert body["message"] == "User already exists"


def test_auth_register_invalid_role_teacher(client):
    response = _post_register(
        client,
        {
            "name": "Sneaky Teacher",
            "email": "sneaky@study.com",
            "password": "securepass",
            "role": "teacher",
            "phone": "9876543210",
        },
    )

    # Schema validates role with OneOf(["student", "parent"]).
    assert response.status_code == 400
    body = response.get_json()
    assert body["message"] == "Validation error"
    assert "errors" in body
    assert "role" in body["errors"]


def test_auth_register_missing_phone(client):
    response = _post_register(
        client,
        {
            "name": "No Phone",
            "email": "nophone@study.com",
            "password": "securepass",
            "role": "student",
        },
    )

    assert response.status_code == 400
    body = response.get_json()
    assert body["message"] == "Validation error"
    assert "errors" in body
    assert "phone" in body["errors"]


def test_auth_register_invalid_data_type_email(client):
    response = _post_register(
        client,
        {
            "name": "Bad Email",
            "email": 12345,
            "password": "securepass",
            "role": "student",
            "phone": "9876543210",
        },
    )

    assert response.status_code == 400
    body = response.get_json()
    assert body["message"] == "Validation error"
    assert "errors" in body
    assert "email" in body["errors"]


def test_auth_register_empty_input(client):
    response = _post_register(client, {})

    assert response.status_code == 400
    body = response.get_json()
    assert body["message"] == "Validation error"
    assert "errors" in body
    assert "name" in body["errors"]
    assert "email" in body["errors"]
    assert "password" in body["errors"]
    assert "role" in body["errors"]
    assert "phone" in body["errors"]
