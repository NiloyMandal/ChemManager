from datetime import datetime

from extensions import db
from models import CoachingClass

BASE_URL = "/api/coaching"


def _delete_session(client, session_id_or_path, token=None, raw_auth_header=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if raw_auth_header is not None:
        headers["Authorization"] = raw_auth_header
    return client.delete(f"{BASE_URL}/{session_id_or_path}", headers=headers)


def _get_session(client, session_id_or_path, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(f"{BASE_URL}/{session_id_or_path}", headers=headers)


def _create_session(app, class_name="To Delete", scheduled_iso="2026-04-12T10:00:00"):
    with app.app_context():
        session = CoachingClass(
            class_name=class_name,
            session_link="https://meet.google.com/delete-test",
            scheduled_datetime=datetime.fromisoformat(scheduled_iso),
        )
        db.session.add(session)
        db.session.commit()
        return session.id


def test_coaching_delete_session_teacher_success(client, app, teacher_token):
    token, _ = teacher_token
    session_id = _create_session(app, class_name="Teacher Deletes Session")

    response = _delete_session(client, session_id, token=token)

    assert response.status_code == 200
    body = response.get_json()
    assert body["message"] == "Session deleted"


def test_coaching_delete_session_removed_from_db_after_delete(client, app, teacher_token):
    token, _ = teacher_token
    session_id = _create_session(app, class_name="Verify Removed")

    delete_response = _delete_session(client, session_id, token=token)
    assert delete_response.status_code == 200

    fetch_response = _get_session(client, session_id, token=token)
    assert fetch_response.status_code == 404


def test_coaching_delete_session_student_forbidden(client, app, student_token):
    token, _ = student_token
    session_id = _create_session(app, class_name="Student Cannot Delete")

    response = _delete_session(client, session_id, token=token)

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Only tutor allowed"


def test_coaching_delete_session_parent_forbidden(client, app, parent_token):
    token, _ = parent_token
    session_id = _create_session(app, class_name="Parent Cannot Delete")

    response = _delete_session(client, session_id, token=token)

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Only tutor allowed"

