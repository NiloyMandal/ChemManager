from datetime import datetime, timedelta, timezone

from werkzeug.security import generate_password_hash

from extensions import db
from models import Role, User
from models.meeting import Meeting

BASE_URL = "/api/meetings/my"


def _get_my_meetings(client, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(BASE_URL, headers=headers)


def _create_user(app, *, role_name, name, email):
    with app.app_context():
        role = Role.query.filter_by(name=role_name).first()
        user = User(
            name=name,
            email=email,
            password_hash=generate_password_hash("Pass12345"),
            role=role,
        )
        db.session.add(user)
        db.session.commit()
        return user.id


def _create_meeting(
    app,
    *,
    meeting_name,
    scheduled_at,
    organizer_id,
    participant_id,
    duration_minutes=15,
    status="scheduled",
    meeting_link=None,
    notes=None,
):
    with app.app_context():
        meeting = Meeting(
            meeting_name=meeting_name,
            scheduled_at=scheduled_at,
            duration_minutes=duration_minutes,
            status=status,
            meeting_link=meeting_link,
            notes=notes,
            organizer_id=organizer_id,
            participant_id=participant_id,
        )
        db.session.add(meeting)
        db.session.commit()
        return meeting.id


def test_meetings_my_returns_only_user_related_meetings(client, app, student_token, teacher_token):
    student_jwt, student_id = student_token
    _, teacher_id = teacher_token

    other_teacher_id = _create_user(
        app,
        role_name="teacher",
        name="Other Teacher",
        email="other-teacher@study.com",
    )
    other_student_id = _create_user(
        app,
        role_name="student",
        name="Other Student",
        email="other-student@study.com",
    )

    now = datetime.now(timezone.utc)
    _create_meeting(
        app,
        meeting_name="Student As Organizer",
        scheduled_at=now + timedelta(days=1),
        organizer_id=student_id,
        participant_id=teacher_id,
    )
    _create_meeting(
        app,
        meeting_name="Student As Participant",
        scheduled_at=now + timedelta(days=2),
        organizer_id=teacher_id,
        participant_id=student_id,
    )
    _create_meeting(
        app,
        meeting_name="Unrelated Meeting",
        scheduled_at=now + timedelta(days=3),
        organizer_id=other_teacher_id,
        participant_id=other_student_id,
    )

    response = _get_my_meetings(client, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()
    names = {item["meeting_name"] for item in body["meetings"]}
    assert names == {"Student As Organizer", "Student As Participant"}


def test_meetings_my_results_ordered_desc_by_scheduled_at(client, app, teacher_token, student_token):
    teacher_jwt, teacher_id = teacher_token
    _, student_id = student_token

    now = datetime.now(timezone.utc)
    _create_meeting(
        app,
        meeting_name="Old",
        scheduled_at=now + timedelta(days=1),
        organizer_id=teacher_id,
        participant_id=student_id,
    )
    _create_meeting(
        app,
        meeting_name="New",
        scheduled_at=now + timedelta(days=3),
        organizer_id=teacher_id,
        participant_id=student_id,
    )
    _create_meeting(
        app,
        meeting_name="Middle",
        scheduled_at=now + timedelta(days=2),
        organizer_id=teacher_id,
        participant_id=student_id,
    )

    response = _get_my_meetings(client, token=teacher_jwt)

    assert response.status_code == 200
    names_in_order = [item["meeting_name"] for item in response.get_json()["meetings"]]
    assert names_in_order == ["New", "Middle", "Old"]


def test_meetings_my_counterpart_name_changes_by_requesting_user(client, app, teacher_token, student_token):
    teacher_jwt, teacher_id = teacher_token
    student_jwt, student_id = student_token

    when = datetime.now(timezone.utc) + timedelta(days=1)
    _create_meeting(
        app,
        meeting_name="Counterpart Test",
        scheduled_at=when,
        organizer_id=teacher_id,
        participant_id=student_id,
    )

    teacher_response = _get_my_meetings(client, token=teacher_jwt)
    student_response = _get_my_meetings(client, token=student_jwt)

    teacher_row = teacher_response.get_json()["meetings"][0]
    student_row = student_response.get_json()["meetings"][0]

    assert teacher_row["organizer_name"] == "Test Teacher"
    assert teacher_row["participant_name"] == "Test Student"
    assert teacher_row["counterpart_name"] == "Test Student"

    assert student_row["organizer_name"] == "Test Teacher"
    assert student_row["participant_name"] == "Test Student"
    assert student_row["counterpart_name"] == "Test Teacher"


def test_meetings_my_auto_completes_past_scheduled_meeting(client, app, teacher_token, student_token):
    teacher_jwt, teacher_id = teacher_token
    _, student_id = student_token

    past_time = datetime.now(timezone.utc) - timedelta(hours=3)
    meeting_id = _create_meeting(
        app,
        meeting_name="Past Scheduled",
        scheduled_at=past_time,
        organizer_id=teacher_id,
        participant_id=student_id,
        duration_minutes=30,
        status="scheduled",
    )

    response = _get_my_meetings(client, token=teacher_jwt)

    assert response.status_code == 200
    row = next(item for item in response.get_json()["meetings"] if item["id"] == meeting_id)
    assert row["status"] == "completed"

    with app.app_context():
        meeting = db.session.get(Meeting, meeting_id)
        assert meeting.status == "completed"


def test_meetings_my_notes_fallback_to_empty_string(client, app, teacher_token, student_token):
    teacher_jwt, teacher_id = teacher_token
    _, student_id = student_token

    meeting_id = _create_meeting(
        app,
        meeting_name="No Notes Meeting",
        scheduled_at=datetime.now(timezone.utc) + timedelta(days=1),
        organizer_id=teacher_id,
        participant_id=student_id,
        notes=None,
    )

    response = _get_my_meetings(client, token=teacher_jwt)

    assert response.status_code == 200
    row = next(item for item in response.get_json()["meetings"] if item["id"] == meeting_id)
    assert row["notes"] == ""


def test_meetings_my_unauthenticated_returns_401(client):
    response = _get_my_meetings(client, token=None)

    assert response.status_code == 401
