import uuid

from flask_jwt_extended import create_access_token
from werkzeug.security import generate_password_hash

from extensions import db
from models import Doubt, Role, User

BASE_URL = "/api/doubts/my"


def _get_my_doubts(client, token=None, raw_auth_header=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if raw_auth_header is not None:
        headers["Authorization"] = raw_auth_header
    return client.get(BASE_URL, headers=headers)


def _create_student_with_token(app):
    with app.app_context():
        role = Role.query.filter_by(name="student").first()
        tag = uuid.uuid4().hex[:8]
        user = User(
            name=f"Student {tag}",
            email=f"student-{tag}@study.com",
            password_hash=generate_password_hash("Pass12345"),
            role=role,
        )
        db.session.add(user)
        db.session.flush()
        token = create_access_token(identity=str(user.id), additional_claims={"role": "student"})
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


def test_doubts_my_student_gets_only_own_doubts(client, app):
    token_a, student_a_id = _create_student_with_token(app)
    _, student_b_id = _create_student_with_token(app)

    own_1 = _create_doubt(app, student_a_id, "Own pending doubt", status="pending")
    own_2 = _create_doubt(app, student_a_id, "Own resolved doubt", status="resolved", tutor_reply="Tutor answer")
    _create_doubt(app, student_b_id, "Other student's doubt", status="pending")

    response = _get_my_doubts(client, token=token_a)

    assert response.status_code == 200
    body = response.get_json()
    assert "my_doubts" in body

    ids = [d["id"] for d in body["my_doubts"]]
    assert own_1 in ids
    assert own_2 in ids
    assert len(ids) == 2


def test_doubts_my_student_empty_when_no_doubts(client, app):
    token, _ = _create_student_with_token(app)

    response = _get_my_doubts(client, token=token)

    assert response.status_code == 200
    body = response.get_json()
    assert body["my_doubts"] == []


def test_doubts_my_response_shape_contains_expected_fields(client, app):
    token, student_id = _create_student_with_token(app)
    doubt_id = _create_doubt(
        app,
        student_id,
        "Shape validation doubt",
        status="resolved",
        tutor_reply="Resolved answer",
    )

    response = _get_my_doubts(client, token=token)

    assert response.status_code == 200
    data = response.get_json()["my_doubts"]
    row = next(item for item in data if item["id"] == doubt_id)

    assert set(["id", "question_text", "status", "created_at"]).issubset(row.keys())
    assert row["question_text"] == "Shape validation doubt"
    assert row["status"] == "resolved"
    assert row["tutor_reply"] == "Resolved answer"
