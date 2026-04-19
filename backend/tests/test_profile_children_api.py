import uuid

from werkzeug.security import generate_password_hash

from extensions import db
from models import Role, User

BASE_URL = "/api/profile/children"


def _get_children(client, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(BASE_URL, headers=headers)


def _create_student(app, *, name, email, class_id=None, parent_id=None):
    with app.app_context():
        student_role = Role.query.filter_by(name="student").first()
        student = User(
            name=name,
            email=email,
            password_hash=generate_password_hash("StudentPass123"),
            role=student_role,
            class_id=class_id,
            parent_id=parent_id,
        )
        db.session.add(student)
        db.session.commit()
        return student.id


def test_profile_children_parent_gets_linked_children(client, app, parent_token):
    parent_jwt, _ = parent_token

    response = _get_children(client, token=parent_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert isinstance(body, list)
    assert len(body) == 1

    child = body[0]
    assert "id" in child
    assert "name" in child
    assert "email" in child
    assert "class_name" in child
    assert child["class_name"] == "JEE Advanced Batch 1"


def test_profile_children_parent_with_no_children_gets_empty_list(client, app):
    from tests.conftest import _make_user

    tag = uuid.uuid4().hex[:8]
    parent_jwt, _ = _make_user(
        app,
        name="No Child Parent",
        email=f"parent-nochild-{tag}@study.com",
        password="ParentPass123",
        role_name="parent",
    )

    response = _get_children(client, token=parent_jwt)

    assert response.status_code == 200
    assert response.get_json() == []


def test_profile_children_parent_gets_only_own_children(client, app, parent_token, sample_class):
    parent_jwt, parent_id = parent_token

    other_parent_id = _create_student(
        app,
        name="Other Parent Child",
        email=f"other-parent-child-{uuid.uuid4().hex[:8]}@study.com",
        class_id=sample_class,
        parent_id=None,
    )

    _create_student(
        app,
        name="Second Own Child",
        email=f"own-second-{uuid.uuid4().hex[:8]}@study.com",
        class_id=sample_class,
        parent_id=parent_id,
    )

    response = _get_children(client, token=parent_jwt)

    assert response.status_code == 200
    body = response.get_json()
    returned_ids = {item["id"] for item in body}

    assert len(body) == 2
    assert other_parent_id not in returned_ids


def test_profile_children_includes_child_with_no_class(client, app, parent_token):
    parent_jwt, parent_id = parent_token

    _create_student(
        app,
        name="No Class Child",
        email=f"no-class-{uuid.uuid4().hex[:8]}@study.com",
        class_id=None,
        parent_id=parent_id,
    )

    response = _get_children(client, token=parent_jwt)

    assert response.status_code == 200
    body = response.get_json()

    no_class_children = [item for item in body if item["name"] == "No Class Child"]
    assert len(no_class_children) == 1
    assert no_class_children[0]["class_name"] is None


def test_profile_children_teacher_forbidden(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_children(client, token=teacher_jwt)

    assert response.status_code == 403


def test_profile_children_student_forbidden(client, student_token):
    student_jwt, _ = student_token

    response = _get_children(client, token=student_jwt)

    assert response.status_code == 403


def test_profile_children_unauthenticated_returns_401(client):
    response = _get_children(client, token=None)

    assert response.status_code == 401
