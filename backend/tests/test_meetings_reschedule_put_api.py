from datetime import datetime, timedelta, timezone

import pytest

from models.meeting import Meeting

from extensions import db

BASE_URL = "/api/meetings"


def _reschedule_meeting(client, meeting_id, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.put(f"{BASE_URL}/{meeting_id}/reschedule", json=payload, headers=headers)


def _create_meeting(app, *, meeting_name, organizer_id, participant_id, status="scheduled"):
    with app.app_context():
        meeting = Meeting(
            meeting_name=meeting_name,
            scheduled_at=datetime.now(timezone.utc) + timedelta(days=2),
            duration_minutes=30,
            status=status,
            organizer_id=organizer_id,
            participant_id=participant_id,
        )
        db.session.add(meeting)
        db.session.commit()
        return meeting.id


def test_meetings_reschedule_teacher_success_with_new_time_and_duration(client, app, teacher_token, student_token):
    teacher_jwt, teacher_id = teacher_token
    _, student_id = student_token

    meeting_id = _create_meeting(
        app,
        meeting_name="Reschedule Me",
        organizer_id=teacher_id,
        participant_id=student_id,
        status="scheduled",
    )

    payload = {
        "scheduled_at": "2027-02-10T14:45:00",
        "duration_minutes": 45,
    }
    response = _reschedule_meeting(client, meeting_id, payload, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json()["message"] == "Meeting rescheduled successfully"

    with app.app_context():
        meeting = db.session.get(Meeting, meeting_id)
        assert meeting.duration_minutes == 45
        assert meeting.scheduled_at.replace(tzinfo=None).isoformat(timespec="seconds") == "2027-02-10T14:45:00"


def test_meetings_reschedule_teacher_success_without_duration_keeps_existing_duration(client, app, teacher_token, student_token):
    teacher_jwt, teacher_id = teacher_token
    _, student_id = student_token

    meeting_id = _create_meeting(
        app,
        meeting_name="Keep Duration",
        organizer_id=teacher_id,
        participant_id=student_id,
        status="scheduled",
    )

    response = _reschedule_meeting(
        client,
        meeting_id,
        {"scheduled_at": "2027-02-11T10:00:00"},
        token=teacher_jwt,
    )

    assert response.status_code == 200

    with app.app_context():
        meeting = db.session.get(Meeting, meeting_id)
        assert meeting.duration_minutes == 30
        assert meeting.scheduled_at.replace(tzinfo=None).isoformat(timespec="seconds") == "2027-02-11T10:00:00"


def test_meetings_reschedule_missing_scheduled_at_returns_400(client, app, teacher_token, student_token):
    teacher_jwt, teacher_id = teacher_token
    _, student_id = student_token

    meeting_id = _create_meeting(
        app,
        meeting_name="Missing Time",
        organizer_id=teacher_id,
        participant_id=student_id,
        status="scheduled",
    )

    response = _reschedule_meeting(client, meeting_id, {"duration_minutes": 25}, token=teacher_jwt)

    assert response.status_code == 400


def test_meetings_reschedule_invalid_datetime_raises_value_error(client, app, teacher_token, student_token):
    teacher_jwt, teacher_id = teacher_token
    _, student_id = student_token

    meeting_id = _create_meeting(
        app,
        meeting_name="Bad Time",
        organizer_id=teacher_id,
        participant_id=student_id,
        status="scheduled",
    )

    response = _reschedule_meeting(client, meeting_id, {"scheduled_at": "not-a-date"}, token=teacher_jwt)

    assert response.status_code == 400


def test_meetings_reschedule_teacher_cannot_reschedule_cancelled_meeting(client, app, teacher_token, student_token):
    teacher_jwt, teacher_id = teacher_token
    _, student_id = student_token

    meeting_id = _create_meeting(
        app,
        meeting_name="Cancelled Meeting",
        organizer_id=teacher_id,
        participant_id=student_id,
        status="cancelled",
    )

    response = _reschedule_meeting(
        client,
        meeting_id,
        {"scheduled_at": "2027-02-12T09:00:00"},
        token=teacher_jwt,
    )

    assert response.status_code == 400


def test_meetings_reschedule_teacher_cannot_reschedule_completed_meeting(client, app, teacher_token, student_token):
    teacher_jwt, teacher_id = teacher_token
    _, student_id = student_token

    meeting_id = _create_meeting(
        app,
        meeting_name="Completed Meeting",
        organizer_id=teacher_id,
        participant_id=student_id,
        status="completed",
    )

    response = _reschedule_meeting(
        client,
        meeting_id,
        {"scheduled_at": "2027-02-12T11:00:00"},
        token=teacher_jwt,
    )

    assert response.status_code == 400


def test_meetings_reschedule_student_forbidden(client, app, teacher_token, student_token):
    _, teacher_id = teacher_token
    student_jwt, student_id = student_token

    meeting_id = _create_meeting(
        app,
        meeting_name="Student Forbidden",
        organizer_id=teacher_id,
        participant_id=student_id,
        status="scheduled",
    )

    response = _reschedule_meeting(
        client,
        meeting_id,
        {"scheduled_at": "2027-02-13T10:00:00"},
        token=student_jwt,
    )

    assert response.status_code == 403


def test_meetings_reschedule_parent_forbidden(client, app, teacher_token, student_token, parent_token):
    _, teacher_id = teacher_token
    _, student_id = student_token
    parent_jwt, _ = parent_token

    meeting_id = _create_meeting(
        app,
        meeting_name="Parent Forbidden",
        organizer_id=teacher_id,
        participant_id=student_id,
        status="scheduled",
    )

    response = _reschedule_meeting(
        client,
        meeting_id,
        {"scheduled_at": "2027-02-13T11:00:00"},
        token=parent_jwt,
    )

    assert response.status_code == 403


def test_meetings_reschedule_nonexistent_returns_404(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _reschedule_meeting(
        client,
        99999,
        {"scheduled_at": "2027-02-13T12:00:00"},
        token=teacher_jwt,
    )

    assert response.status_code == 404


def test_meetings_reschedule_unauthenticated_returns_401(client):
    response = _reschedule_meeting(client, 1, {"scheduled_at": "2027-02-13T13:00:00"}, token=None)

    assert response.status_code == 401
