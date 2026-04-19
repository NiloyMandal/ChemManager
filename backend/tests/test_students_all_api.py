import uuid

from werkzeug.security import generate_password_hash

from extensions import db
from models import Role, User

BASE_URL = "/api/students/all"


def _get_all_students(client, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(BASE_URL, headers=headers)


def _create_user(app, *, role_name, name, email, class_id=None, parent_id=None, phone=None):
    with app.app_context():
        role = Role.query.filter_by(name=role_name).first()
        user = User(
            name=name,
            email=email,
            password_hash=generate_password_hash("Pass12345"),
            role=role,
            class_id=class_id,
            parent_id=parent_id,
            phone=phone,
        )
        db.session.add(user)
        db.session.commit()
        return user.id


def test_students_all_teacher_gets_only_students(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    tag = uuid.uuid4().hex[:8]

    _create_user(
        app,
        role_name="student",
        name="Student One",
        email=f"student-one-{tag}@study.com",
    )
    _create_user(
        app,
        role_name="student",
        name="Student Two",
        email=f"student-two-{tag}@study.com",
    )
    _create_user(
        app,
        role_name="parent",
        name="A Parent",
        email=f"parent-{tag}@study.com",
    )

    response = _get_all_students(client, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert isinstance(body, list)
    assert len(body) == 2
    assert all(item["role"] == "student" for item in body)


def test_students_all_includes_class_and_parent_fields(client, app, teacher_token, sample_class):
    teacher_jwt, _ = teacher_token
    tag = uuid.uuid4().hex[:8]

    parent_id = _create_user(
        app,
        role_name="parent",
        name="Parent One",
        email=f"parent-link-{tag}@study.com",
        phone="9998887777",
    )
    student_id = _create_user(
        app,
        role_name="student",
        name="Linked Student",
        email=f"linked-student-{tag}@study.com",
        class_id=sample_class,
        parent_id=parent_id,
        phone="1234567890",
    )

    response = _get_all_students(client, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()

    row = next(item for item in body if item["id"] == student_id)
    assert row["name"] == "Linked Student"
    assert row["phone"] == "1234567890"
    assert row["class_id"] == sample_class
    assert row["class_name"] == "JEE Advanced Batch 1"
    assert row["parent_id"] == parent_id
    assert row["parent_name"] == "Parent One"
    assert row["parent_phone"] == "9998887777"


def test_students_all_teacher_with_no_students_gets_empty_list(client, app, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_all_students(client, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json() == []


def test_students_all_student_forbidden(client, student_token):
    student_jwt, _ = student_token

    response = _get_all_students(client, token=student_jwt)

    assert response.status_code == 403


def test_students_all_parent_forbidden(client, parent_token):
    parent_jwt, _ = parent_token

    response = _get_all_students(client, token=parent_jwt)

    assert response.status_code == 403


def test_students_all_unauthenticated_returns_401(client):
    response = _get_all_students(client, token=None)

    assert response.status_code == 401
 
 