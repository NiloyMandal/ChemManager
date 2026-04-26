import uuid

from werkzeug.security import generate_password_hash

from extensions import db
from models import Role, User

BASE_URL = "/api/students"


def _get_student_detail(client, student_id, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(f"{BASE_URL}/{student_id}", headers=headers)


def _create_user(
    app,
    *,
    role_name,
    name,
    email,
    class_id=None,
    parent_id=None,
    phone=None,
    roll_number=None,
):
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
            roll_number=roll_number,
        )
        db.session.add(user)
        db.session.commit()
        return user.id


def test_students_detail_teacher_gets_student_details(client, app, teacher_token, sample_class):
    teacher_jwt, _ = teacher_token
    tag = uuid.uuid4().hex[:8]

    parent_id = _create_user(
        app,
        role_name="parent",
        name="Parent Linked",
        email=f"parent-linked-{tag}@study.com",
        phone="9991234567",
    )
    student_id = _create_user(
        app,
        role_name="student",
        name="Student Linked",
        email=f"student-linked-{tag}@study.com",
        class_id=sample_class,
        parent_id=parent_id,
        phone="8881234567",
        roll_number="JEE-1001",
    )

    response = _get_student_detail(client, student_id, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["id"] == student_id
    assert body["name"] == "Student Linked"
    assert body["email"] == f"student-linked-{tag}@study.com"
    assert body["phone"] == "8881234567"
    assert body["roll_number"] == "JEE-1001"
    assert body["class_id"] == sample_class
    assert body["class_name"] == "JEE Advanced Batch 1"
    assert body["role"] == "student"
    assert body["parent_id"] == parent_id
    assert body["parent_name"] == "Parent Linked"
    assert body["parent_phone"] == "9991234567"


def test_students_detail_teacher_gets_student_without_class_or_parent(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    tag = uuid.uuid4().hex[:8]

    student_id = _create_user(
        app,
        role_name="student",
        name="Solo Student",
        email=f"solo-student-{tag}@study.com",
        class_id=None,
        parent_id=None,
    )

    response = _get_student_detail(client, student_id, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["id"] == student_id
    assert body["class_id"] is None
    assert body["class_name"] is None
    assert body["parent_id"] is None
    assert body["parent_name"] is None
    assert body["parent_email"] is None
    assert body["parent_phone"] is None


def test_students_detail_nonexistent_student_returns_404(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_student_detail(client, 99999, token=teacher_jwt)

    assert response.status_code == 404


def test_students_detail_non_student_user_returns_400(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    tag = uuid.uuid4().hex[:8]

    parent_id = _create_user(
        app,
        role_name="parent",
        name="Actual Parent",
        email=f"actual-parent-{tag}@study.com",
    )

    response = _get_student_detail(client, parent_id, token=teacher_jwt)

    assert response.status_code == 400


def test_students_detail_student_forbidden(client, student_token):
    student_jwt, student_id = student_token

    response = _get_student_detail(client, student_id, token=student_jwt)

    assert response.status_code == 403


def test_students_detail_parent_forbidden(client, parent_token, student_token):
    parent_jwt, _ = parent_token
    _, student_id = student_token

    response = _get_student_detail(client, student_id, token=parent_jwt)

    assert response.status_code == 403


def test_students_detail_unauthenticated_returns_401(client, student_token):
    _, student_id = student_token

    response = _get_student_detail(client, student_id, token=None)

    assert response.status_code == 401
