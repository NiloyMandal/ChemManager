from datetime import datetime, timedelta, timezone

from models.meeting import Meeting

from extensions import db

BASE_URL = "/api/meetings"


def _update_notes(client, meeting_id, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.put(f"{BASE_URL}/{meeting_id}/notes", json=payload, headers=headers)


def _create_meeting(app, *, meeting_name, organizer_id, participant_id, notes=""):
    with app.app_context():
        meeting = Meeting(
            meeting_name=meeting_name,
            scheduled_at=datetime.now(timezone.utc) + timedelta(days=1),
            duration_minutes=30,
            status="scheduled",
            organizer_id=organizer_id,
            participant_id=participant_id,
            notes=notes,
        )
        db.session.add(meeting)
        db.session.commit()
        return meeting.id


def test_meetings_notes_organizer_can_update_notes(client, app, teacher_token, student_token):
    teacher_jwt, teacher_id = teacher_token
    _, student_id = student_token

    meeting_id = _create_meeting(
        app,
        meeting_name="Organizer Notes",
        organizer_id=teacher_id,
        participant_id=student_id,
    )

    response = _update_notes(client, meeting_id, {"notes": "Organizer note update"}, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["message"] == "Notes updated"
    assert body["notes"] == "Organizer note update"

    with app.app_context():
        meeting = db.session.get(Meeting, meeting_id)
        assert meeting.notes == "Organizer note update"


def test_meetings_notes_participant_can_update_notes(client, app, teacher_token, student_token):
    _, teacher_id = teacher_token
    student_jwt, student_id = student_token

    meeting_id = _create_meeting(
        app,
        meeting_name="Participant Notes",
        organizer_id=teacher_id,
        participant_id=student_id,
    )

    response = _update_notes(client, meeting_id, {"notes": "Participant note update"}, token=student_jwt)

    assert response.status_code == 200

    with app.app_context():
        meeting = db.session.get(Meeting, meeting_id)
        assert meeting.notes == "Participant note update"


def test_meetings_notes_missing_notes_defaults_to_empty(client, app, teacher_token, student_token):
    teacher_jwt, teacher_id = teacher_token
    _, student_id = student_token

    meeting_id = _create_meeting(
        app,
        meeting_name="Default Notes",
        organizer_id=teacher_id,
        participant_id=student_id,
        notes="Existing note",
    )

    response = _update_notes(client, meeting_id, {}, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["notes"] == ""

    with app.app_context():
        meeting = db.session.get(Meeting, meeting_id)
        assert meeting.notes == ""


def test_meetings_notes_unrelated_user_forbidden(client, app, teacher_token, student_token, parent_token):
    teacher_jwt, teacher_id = teacher_token
    _, student_id = student_token
    parent_jwt, _ = parent_token

    meeting_id = _create_meeting(
        app,
        meeting_name="Forbidden Notes",
        organizer_id=teacher_id,
        participant_id=student_id,
    )

    response = _update_notes(client, meeting_id, {"notes": "Should fail"}, token=parent_jwt)

    assert response.status_code == 403


def test_meetings_notes_nonexistent_returns_404(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _update_notes(client, 99999, {"notes": "No meeting"}, token=teacher_jwt)

    assert response.status_code == 404


def test_meetings_notes_unauthenticated_returns_401(client):
    response = _update_notes(client, 1, {"notes": "No token"}, token=None)

    assert response.status_code == 401
