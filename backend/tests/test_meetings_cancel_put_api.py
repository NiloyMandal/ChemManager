from datetime import datetime, timedelta, timezone

from models.meeting import Meeting

from extensions import db

BASE_URL = "/api/meetings"

def _cancel_meeting(client, meeting_id, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.put(f"{BASE_URL}/{meeting_id}/cancel", headers=headers)


def _create_meeting(app, *, meeting_name, organizer_id, participant_id, status="scheduled"):
    with app.app_context():
        meeting = Meeting(
            meeting_name=meeting_name,
            scheduled_at=datetime.now(timezone.utc) + timedelta(days=1),
            duration_minutes=30,
            status=status,
            organizer_id=organizer_id,
            participant_id=participant_id,
        )
        db.session.add(meeting)
        db.session.commit()
        return meeting.id


def test_meetings_cancel_organizer_can_cancel(client, app, teacher_token, student_token):
    teacher_jwt, teacher_id = teacher_token
    _, student_id = student_token

    meeting_id = _create_meeting(
        app,
        meeting_name="Organizer Cancel",
        organizer_id=teacher_id,
        participant_id=student_id,
    )

    response = _cancel_meeting(client, meeting_id, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json()["message"] == "Meeting cancelled successfully"

    with app.app_context():
        meeting = db.session.get(Meeting, meeting_id)
        assert meeting.status == "cancelled"


def test_meetings_cancel_participant_can_cancel(client, app, teacher_token, student_token):
    _, teacher_id = teacher_token
    student_jwt, student_id = student_token

    meeting_id = _create_meeting(
        app,
        meeting_name="Participant Cancel",
        organizer_id=teacher_id,
        participant_id=student_id,
    )

    response = _cancel_meeting(client, meeting_id, token=student_jwt)

    assert response.status_code == 200

    with app.app_context():
        meeting = db.session.get(Meeting, meeting_id)
        assert meeting.status == "cancelled"


def test_meetings_cancel_unrelated_user_forbidden(client, app, teacher_token, student_token, parent_token):
    teacher_jwt, teacher_id = teacher_token
    _, student_id = student_token
    parent_jwt, _ = parent_token

    meeting_id = _create_meeting(
        app,
        meeting_name="Unauthorized Cancel",
        organizer_id=teacher_id,
        participant_id=student_id,
    )

    response = _cancel_meeting(client, meeting_id, token=parent_jwt)

    assert response.status_code == 403

    with app.app_context():
        meeting = db.session.get(Meeting, meeting_id)
        assert meeting.status == "scheduled"


def test_meetings_cancel_nonexistent_returns_404(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _cancel_meeting(client, 99999, token=teacher_jwt)

    assert response.status_code == 404


def test_meetings_cancel_unauthenticated_returns_401(client):
    response = _cancel_meeting(client, 1, token=None)

    assert response.status_code == 401
