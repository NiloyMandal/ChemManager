import uuid

from flask_jwt_extended import create_access_token
from werkzeug.security import generate_password_hash

from extensions import db
from models import CoachingClass, Role, User

BASE_URL = "/api/coaching/stats"


def _get_stats(client, token=None, raw_auth_header=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if raw_auth_header is not None:
        headers["Authorization"] = raw_auth_header
    return client.get(BASE_URL, headers=headers)


def _create_class(app, class_name):
    with app.app_context():
        c = CoachingClass(class_name=class_name)
        db.session.add(c)
        db.session.commit()
        return c.id


def _create_student(app, class_id=None, parent_id=None):
    with app.app_context():
        role = Role.query.filter_by(name="student").first()
        tag = uuid.uuid4().hex[:8]
        user = User(
            name=f"Student {tag}",
            email=f"student-{tag}@study.com",
            password_hash=generate_password_hash("Pass12345"),
            role=role,
            class_id=class_id,
            parent_id=parent_id,
        )
        db.session.add(user)
        db.session.commit()
        return user.id


def _create_role_token_user(app, role_name):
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


def test_coaching_stats_teacher_gets_accurate_counts(client, app, teacher_token):
    token, _ = teacher_token

    class_a_id = _create_class(app, "Batch A")
    class_b_id = _create_class(app, "Batch B")

    _create_student(app, class_id=class_a_id)
    _create_student(app, class_id=class_a_id)
    _create_student(app, class_id=class_b_id)
    _create_student(app, class_id=None)

    response = _get_stats(client, token=token)

    assert response.status_code == 200
    data = response.get_json()
    assert isinstance(data, list)

    by_id = {row["id"]: row for row in data}
    assert by_id[class_a_id]["class_name"] == "Batch A"
    assert by_id[class_a_id]["student_count"] == 2
    assert by_id[class_b_id]["class_name"] == "Batch B"
    assert by_id[class_b_id]["student_count"] == 1


def test_coaching_stats_teacher_empty_when_no_batches(client, teacher_token):
    token, _ = teacher_token

    response = _get_stats(client, token=token)

    assert response.status_code == 200
    data = response.get_json()
    assert data == []

def test_coaching_stats_forbidden_for_student(client, student_token):
    token, _ = student_token

    response = _get_stats(client, token=token)

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Only tutor allowed"


def test_coaching_stats_forbidden_for_parent(client, parent_token):
    token, _ = parent_token

    response = _get_stats(client, token=token)

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Only tutor allowed"
