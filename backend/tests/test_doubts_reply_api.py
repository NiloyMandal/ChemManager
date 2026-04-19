import json
import uuid

from flask_jwt_extended import create_access_token
from werkzeug.security import generate_password_hash

from extensions import db
from models import Doubt, Role, User

BASE_URL = "/api/doubts"
COMMON_HEADERS = {"Content-Type": "application/json"}


def _put_reply(client, doubt_id_or_path, payload, token=None, raw_auth_header=None):
    headers = dict(COMMON_HEADERS)
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if raw_auth_header is not None:
        headers["Authorization"] = raw_auth_header
    return client.put(f"{BASE_URL}/{doubt_id_or_path}/reply", data=json.dumps(payload), headers=headers)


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


def _create_doubt(app, student_id, question_text, status="pending", tutor_reply=None, tutor_id=None):
    with app.app_context():
        doubt = Doubt(
            question_text=question_text,
            student_id=student_id,
            status=status,
            tutor_reply=tutor_reply,
            tutor_id=tutor_id,
        )
        db.session.add(doubt)
        db.session.commit()
        return doubt.id


def _fetch_doubt(app, doubt_id):
    with app.app_context():
        return db.session.get(Doubt, doubt_id)


def test_doubts_reply_teacher_success_updates_doubt(client, app):
    teacher_token, teacher_id = _create_user_with_token(app, "teacher")
    _, student_id = _create_user_with_token(app, "student")
    doubt_id = _create_doubt(app, student_id, "What is pH?", status="pending")

    response = _put_reply(
        client,
        doubt_id,
        {"tutor_reply": "pH is the negative logarithm of hydrogen ion concentration."},
        token=teacher_token,
    )

    assert response.status_code == 200
    body = response.get_json()
    assert body["id"] == doubt_id
    assert body["status"] == "resolved"
    assert body["tutor_reply"].startswith("pH is")

    updated = _fetch_doubt(app, doubt_id)
    assert updated.status == "resolved"
    assert updated.tutor_id == teacher_id
    assert updated.replied_at is not None




def test_doubts_reply_forbidden_parent(client, app):
    parent_token, _ = _create_user_with_token(app, "parent")
    _, student_id = _create_user_with_token(app, "student")
    doubt_id = _create_doubt(app, student_id, "Parent tries to reply", status="pending")

    response = _put_reply(client, doubt_id, {"tutor_reply": "Not allowed"}, token=parent_token)

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Only tutor allowed"


def test_doubts_reply_empty_tutor_reply_returns_400(client, app):
    teacher_token, _ = _create_user_with_token(app, "teacher")
    _, student_id = _create_user_with_token(app, "student")
    doubt_id = _create_doubt(app, student_id, "Empty tutor_reply case", status="pending")

    response = _put_reply(client, doubt_id, {"tutor_reply": ""}, token=teacher_token)

    assert response.status_code == 400
    body = response.get_json()
    assert "tutor_reply" in body["messages"]

