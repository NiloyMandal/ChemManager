import uuid

from werkzeug.security import generate_password_hash

from extensions import db
from models import Role, User

BASE_URL = "/api/students/parents"


def _get_all_parents(client, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(BASE_URL, headers=headers)


def _create_user(app, *, role_name, name, email, phone=None):
    with app.app_context():
        role = Role.query.filter_by(name=role_name).first()
        user = User(
            name=name,
            email=email,
            password_hash=generate_password_hash("Pass12345"),
            role=role,
            phone=phone,
        )
        db.session.add(user)
        db.session.commit()
        return user.id


def test_students_parents_teacher_gets_only_parent_users(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    tag = uuid.uuid4().hex[:8]

    _create_user(
        app,
        role_name="parent",
        name="Parent One",
        email=f"parent-one-{tag}@study.com",
        phone="9990001111",
    )
    _create_user(
        app,
        role_name="parent",
        name="Parent Two",
        email=f"parent-two-{tag}@study.com",
        phone="9990002222",
    )
    _create_user(
        app,
        role_name="student",
        name="Student One",
        email=f"student-one-{tag}@study.com",
    )

    response = _get_all_parents(client, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()

    assert isinstance(body, list)
    assert len(body) == 2
    emails = {item["email"] for item in body}
    assert f"parent-one-{tag}@study.com" in emails
    assert f"parent-two-{tag}@study.com" in emails


def test_students_parents_returns_parent_payload_shape(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    tag = uuid.uuid4().hex[:8]

    _create_user(
        app,
        role_name="parent",
        name="Parent Shape",
        email=f"parent-shape-{tag}@study.com",
        phone="8887776666",
    )

    response = _get_all_parents(client, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    row = next(item for item in body if item["email"] == f"parent-shape-{tag}@study.com")

    assert set(row.keys()) == {"id", "name", "email", "phone"}
    assert row["name"] == "Parent Shape"
    assert row["phone"] == "8887776666"


def test_students_parents_teacher_with_no_parents_gets_empty_list(client, app, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_all_parents(client, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json() == []


def test_students_parents_student_forbidden(client, student_token):
    student_jwt, _ = student_token

    response = _get_all_parents(client, token=student_jwt)

    assert response.status_code == 403


def test_students_parents_parent_forbidden(client, parent_token):
    parent_jwt, _ = parent_token

    response = _get_all_parents(client, token=parent_jwt)

    assert response.status_code == 403


def test_students_parents_unauthenticated_returns_401(client):
    response = _get_all_parents(client, token=None)

    assert response.status_code == 401
