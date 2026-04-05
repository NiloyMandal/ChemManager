import uuid

from flask_jwt_extended import create_access_token
from werkzeug.security import generate_password_hash

from extensions import db
from models import Role, User

BASE_URL = "/api/fees/students"


def _get_students(client, token=None, raw_auth_header=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if raw_auth_header is not None:
        headers["Authorization"] = raw_auth_header
    return client.get(BASE_URL, headers=headers)


def _create_user_with_token(app, role_name):
    with app.app_context():
        role = Role.query.filter_by(name=role_name).first()
        tag = uuid.uuid4().hex[:8]
        user = User(
            name=f"{role_name.title()} {tag}",
            email=f"{role_name}-{tag}@study.com",
            password_hash=generate_password_hash("Pass12345"),
            role=role,
        )
        db.session.add(user)
        db.session.flush()
        token = create_access_token(identity=str(user.id), additional_claims={"role": role_name})
        db.session.commit()
        return token, user.id


def test_fees_students_teacher_gets_only_students(client, app):
    teacher_token, _ = _create_user_with_token(app, "teacher")
    _, student1_id = _create_user_with_token(app, "student")
    _, student2_id = _create_user_with_token(app, "student")
    _create_user_with_token(app, "parent")
    _create_user_with_token(app, "teacher")

    response = _get_students(client, token=teacher_token)

    assert response.status_code == 200
    rows = response.get_json()
    assert isinstance(rows, list)

    ids = [item["id"] for item in rows]
    assert student1_id in ids
    assert student2_id in ids

    # Every returned user must be a student email pattern from our helper.
    emails = [item["email"] for item in rows]
    assert all(email.startswith("student-") for email in emails)


def test_fees_students_teacher_empty_when_no_students(client, app):
    teacher_token, _ = _create_user_with_token(app, "teacher")
    _create_user_with_token(app, "parent")
    _create_user_with_token(app, "teacher")

    response = _get_students(client, token=teacher_token)

    assert response.status_code == 200
    rows = response.get_json()
    assert rows == []


def test_fees_students_response_shape(client, app):
    teacher_token, _ = _create_user_with_token(app, "teacher")
    _, student_id = _create_user_with_token(app, "student")

    response = _get_students(client, token=teacher_token)

    assert response.status_code == 200
    rows = response.get_json()
    row = next(item for item in rows if item["id"] == student_id)

    assert set(["id", "name", "email"]).issubset(row.keys())
    assert isinstance(row["id"], int)
    assert isinstance(row["name"], str)
    assert isinstance(row["email"], str)


def test_fees_students_forbidden_student(client, student_token):
    token, _ = student_token

    response = _get_students(client, token=token)

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Unauthorized"


def test_fees_students_forbidden_parent(client, parent_token):
    token, _ = parent_token

    response = _get_students(client, token=token)

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Unauthorized"


