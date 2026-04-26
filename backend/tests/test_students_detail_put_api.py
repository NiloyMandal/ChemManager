import uuid

from werkzeug.security import generate_password_hash

from extensions import db
from models import Role, User

BASE_URL = "/api/students"


def _update_student(client, student_id, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.put(f"{BASE_URL}/{student_id}", json=payload, headers=headers)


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


def _get_user(app, user_id):
    with app.app_context():
        return db.session.get(User, user_id)


def test_students_put_teacher_updates_student_fields(client, app, teacher_token, sample_class):
    teacher_jwt, _ = teacher_token
    tag = uuid.uuid4().hex[:8]

    parent_id = _create_user(
        app,
        role_name="parent",
        name="Parent Updated",
        email=f"parent-updated-{tag}@study.com",
    )
    student_id = _create_user(
        app,
        role_name="student",
        name="Old Student",
        email=f"student-old-{tag}@study.com",
    )

    payload = {
        "class_id": sample_class,
        "roll_number": "ROLL-501",
        "phone": "9000011111",
        "name": "New Student",
        "parent_id": parent_id,
    }
    response = _update_student(client, student_id, payload, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json()["message"] == "Student updated successfully"

    student = _get_user(app, student_id)
    assert student.class_id == sample_class
    assert student.roll_number == "ROLL-501"
    assert student.phone == "9000011111"
    assert student.name == "New Student"
    assert student.parent_id == parent_id


def test_students_put_teacher_can_clear_class_and_parent(client, app, teacher_token, sample_class):
    teacher_jwt, _ = teacher_token
    tag = uuid.uuid4().hex[:8]

    parent_id = _create_user(
        app,
        role_name="parent",
        name="Parent Clear",
        email=f"parent-clear-{tag}@study.com",
    )
    student_id = _create_user(
        app,
        role_name="student",
        name="Student Clear",
        email=f"student-clear-{tag}@study.com",
        class_id=sample_class,
        parent_id=parent_id,
    )

    response = _update_student(
        client,
        student_id,
        {"class_id": None, "parent_id": None},
        token=teacher_jwt,
    )

    assert response.status_code == 200

    student = _get_user(app, student_id)
    assert student.class_id is None
    assert student.parent_id is None


def test_students_put_invalid_class_id_returns_400(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    tag = uuid.uuid4().hex[:8]

    student_id = _create_user(
        app,
        role_name="student",
        name="Student Invalid Class",
        email=f"student-invalid-class-{tag}@study.com",
    )

    response = _update_student(client, student_id, {"class_id": 99999}, token=teacher_jwt)

    assert response.status_code == 400


def test_students_put_parent_not_found_returns_400(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    tag = uuid.uuid4().hex[:8]

    student_id = _create_user(
        app,
        role_name="student",
        name="Student Invalid Parent",
        email=f"student-invalid-parent-{tag}@study.com",
    )

    response = _update_student(client, student_id, {"parent_id": 99999}, token=teacher_jwt)

    assert response.status_code == 400


def test_students_put_parent_id_must_reference_parent_role(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    tag = uuid.uuid4().hex[:8]

    non_parent_id = _create_user(
        app,
        role_name="teacher",
        name="Not Parent",
        email=f"not-parent-{tag}@study.com",
    )
    student_id = _create_user(
        app,
        role_name="student",
        name="Student Target",
        email=f"student-target-{tag}@study.com",
    )

    response = _update_student(client, student_id, {"parent_id": non_parent_id}, token=teacher_jwt)

    assert response.status_code == 400


def test_students_put_nonexistent_student_returns_404(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _update_student(client, 99999, {"name": "Updated"}, token=teacher_jwt)

    assert response.status_code == 404


def test_students_put_non_student_target_returns_400(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    tag = uuid.uuid4().hex[:8]

    parent_id = _create_user(
        app,
        role_name="parent",
        name="Parent Target",
        email=f"parent-target-{tag}@study.com",
    )

    response = _update_student(client, parent_id, {"name": "Should Fail"}, token=teacher_jwt)

    assert response.status_code == 400


def test_students_put_student_forbidden(client, student_token):
    student_jwt, student_id = student_token

    response = _update_student(client, student_id, {"name": "No Access"}, token=student_jwt)

    assert response.status_code == 403

def test_students_put_parent_forbidden(client, parent_token, student_token):
    parent_jwt, _ = parent_token
    _, student_id = student_token

    response = _update_student(client, student_id, {"name": "No Access"}, token=parent_jwt)

    assert response.status_code == 403


def test_students_put_unauthenticated_returns_401(client, student_token):
    _, student_id = student_token

    response = _update_student(client, student_id, {"name": "No Token"}, token=None)

    assert response.status_code == 401
