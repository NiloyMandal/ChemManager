import uuid

from flask_jwt_extended import create_access_token
from werkzeug.security import generate_password_hash

from extensions import db
from models import Doubt, Role, User

BASE_URL = "/api/doubts/pending"


def _get_pending(client, token=None, raw_auth_header=None):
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


def _create_doubt(app, student_id, question_text, status="pending", tutor_reply=None):
    with app.app_context():
        doubt = Doubt(
            question_text=question_text,
            student_id=student_id,
            status=status,
            tutor_reply=tutor_reply,
        )
        db.session.add(doubt)
        db.session.commit()
        return doubt.id


def test_doubts_pending_teacher_gets_only_pending_doubts(client, app):
    teacher_token, _ = _create_user_with_token(app, "teacher")
    _, student_a_id = _create_user_with_token(app, "student")
    _, student_b_id = _create_user_with_token(app, "student")

    pending_1 = _create_doubt(app, student_a_id, "Pending doubt A", status="pending")
    pending_2 = _create_doubt(app, student_b_id, "Pending doubt B", status="pending")
    _create_doubt(
        app,
        student_a_id,
        "Resolved doubt should be excluded",
        status="resolved",
        tutor_reply="Answer",
    )

    response = _get_pending(client, token=teacher_token)

    assert response.status_code == 200
    body = response.get_json()
    assert "pending_doubts" in body

    ids = [d["id"] for d in body["pending_doubts"]]
    assert pending_1 in ids
    assert pending_2 in ids
    assert len(ids) == 2

def test_doubts_pending_teacher_empty_when_no_pending(client, app):
    teacher_token, _ = _create_user_with_token(app, "teacher")
    _, student_id = _create_user_with_token(app, "student")

    _create_doubt(app, student_id, "Resolved one", status="resolved", tutor_reply="Done")

    response = _get_pending(client, token=teacher_token)

    assert response.status_code == 200
    body = response.get_json()
    assert body["pending_doubts"] == []


def test_doubts_pending_response_shape_contains_required_fields(client, app):
    teacher_token, _ = _create_user_with_token(app, "teacher")
    _, student_id = _create_user_with_token(app, "student")

    doubt_id = _create_doubt(app, student_id, "Pending shape check", status="pending")

    response = _get_pending(client, token=teacher_token)

    assert response.status_code == 200
    rows = response.get_json()["pending_doubts"]
    row = next(item for item in rows if item["id"] == doubt_id)

    assert set(["id", "question_text", "status", "created_at"]).issubset(row.keys())
    assert row["status"] == "pending"


def test_doubts_pending_forbidden_student(client, student_token):
    token, _ = student_token

    response = _get_pending(client, token=token)

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Only tutor allowed"


def test_doubts_pending_forbidden_parent(client, parent_token):
    token, _ = parent_token

    response = _get_pending(client, token=token)

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Only tutor allowed"

