"""Advanced tests for GET /api/coaching/{session_id} only."""

from datetime import datetime

from extensions import db
from models import CoachingClass

BASE_URL = "/api/coaching"


def _get_session(client, session_id_or_path, token=None, raw_auth_header=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if raw_auth_header is not None:
        headers["Authorization"] = raw_auth_header
    return client.get(f"{BASE_URL}/{session_id_or_path}", headers=headers)


def _create_session(app, class_name="JEE Advanced Batch", scheduled_iso="2026-04-10T09:30:00"):
    with app.app_context():
        session = CoachingClass(
            class_name=class_name,
            session_link="https://meet.google.com/chem-class",
            scheduled_datetime=datetime.fromisoformat(scheduled_iso),
        )
        db.session.add(session)
        db.session.commit()
        return session.id


def test_coaching_get_session_teacher_success(client, app, teacher_token):
    token, _ = teacher_token
    session_id = _create_session(app, class_name="Teacher View Session")

    response = _get_session(client, session_id, token=token)

    assert response.status_code == 200
    body = response.get_json()
    assert body["id"] == session_id
    assert body["class_name"] == "Teacher View Session"
    assert body["session_link"] == "https://meet.google.com/chem-class"
    assert "created_at" in body


def test_coaching_get_session_student_success(client, app, student_token):
    token, _ = student_token
    session_id = _create_session(app, class_name="Student View Session")

    response = _get_session(client, session_id, token=token)

    assert response.status_code == 200
    body = response.get_json()
    assert body["id"] == session_id
    assert body["class_name"] == "Student View Session"


def test_coaching_get_session_parent_success(client, app, parent_token):
    token, _ = parent_token
    session_id = _create_session(app, class_name="Parent View Session")

    response = _get_session(client, session_id, token=token)

    assert response.status_code == 200
    body = response.get_json()
    assert body["id"] == session_id
    assert body["class_name"] == "Parent View Session"


def test_coaching_get_session_not_found(client, teacher_token):
    token, _ = teacher_token

    response = _get_session(client, 999999, token=token)

    assert response.status_code == 404
    body = response.get_json()
    assert "Session not found" in body["message"]



def test_coaching_get_session_invalid_token_unauthorized(client, app):
    session_id = _create_session(app, class_name="Bad Token Session")

    response = _get_session(client, session_id, raw_auth_header="Bearer invalid.token.value")

    assert response.status_code == 422
    body = response.get_json()
    assert "msg" in body

