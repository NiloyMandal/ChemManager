import uuid
from datetime import datetime

from flask_jwt_extended import create_access_token
from werkzeug.security import generate_password_hash

from extensions import db
from models import CoachingClass, Role, User

BASE_URL = "/api/coaching/all"


def _get_all(client, token=None, raw_auth_header=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if raw_auth_header is not None:
        headers["Authorization"] = raw_auth_header
    return client.get(BASE_URL, headers=headers)


def _create_class(app, class_name, scheduled_iso):
    with app.app_context():
        session = CoachingClass(
            class_name=class_name,
            scheduled_datetime=datetime.fromisoformat(scheduled_iso),
        )
        db.session.add(session)
        db.session.commit()
        return session.id


def _create_user_with_token(app, role_name, *, class_id=None, parent_id=None):
    with app.app_context():
        role = Role.query.filter_by(name=role_name).first()
        tag = uuid.uuid4().hex[:8]
        user = User(
            name=f"{role_name.title()} User {tag}",
            email=f"{role_name}-{tag}@study.com",
            password_hash=generate_password_hash("Pass12345"),
            role=role,
            class_id=class_id,
            parent_id=parent_id,
        )
        db.session.add(user)
        db.session.flush()

        token = create_access_token(
            identity=str(user.id),
            additional_claims={"role": role_name},
        )
        db.session.commit()
        return token, user.id


def test_coaching_all_teacher_gets_all_sessions_in_desc_order(client, app, teacher_token):
    token, _ = teacher_token

    old_id = _create_class(app, "Batch Old", "2026-04-01T09:00:00")
    mid_id = _create_class(app, "Batch Mid", "2026-04-02T09:00:00")
    new_id = _create_class(app, "Batch New", "2026-04-03T09:00:00")

    response = _get_all(client, token=token)

    assert response.status_code == 200
    body = response.get_json()
    assert "sessions" in body

    returned_ids = [s["id"] for s in body["sessions"]]
    old_idx = returned_ids.index(old_id)
    mid_idx = returned_ids.index(mid_id)
    new_idx = returned_ids.index(new_id)

    assert new_idx < mid_idx < old_idx


def test_coaching_all_student_gets_only_own_class(client, app):
    own_class_id = _create_class(app, "Student Own Class", "2026-04-05T10:00:00")
    _create_class(app, "Other Class", "2026-04-06T10:00:00")

    student_token, _ = _create_user_with_token(app, "student", class_id=own_class_id)

    response = _get_all(client, token=student_token)

    assert response.status_code == 200
    body = response.get_json()
    assert len(body["sessions"]) == 1
    assert body["sessions"][0]["id"] == own_class_id
    assert body["sessions"][0]["class_name"] == "Student Own Class"


def test_coaching_all_student_without_class_gets_empty_list(client, app):
    student_token, _ = _create_user_with_token(app, "student", class_id=None)

    response = _get_all(client, token=student_token)

    assert response.status_code == 200
    body = response.get_json()
    assert body["sessions"] == []


def test_coaching_all_parent_gets_union_of_children_classes(client, app):
    class_one = _create_class(app, "Child Class One", "2026-04-07T11:00:00")
    class_two = _create_class(app, "Child Class Two", "2026-04-08T11:00:00")

    parent_token, parent_id = _create_user_with_token(app, "parent")

    _create_user_with_token(app, "student", class_id=class_one, parent_id=parent_id)
    _create_user_with_token(app, "student", class_id=class_two, parent_id=parent_id)
    _create_user_with_token(app, "student", class_id=class_one, parent_id=parent_id)

    response = _get_all(client, token=parent_token)

    assert response.status_code == 200
    body = response.get_json()
    class_ids = sorted([session["id"] for session in body["sessions"]])
    assert class_ids == sorted([class_one, class_two])
