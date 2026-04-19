import uuid

import pytest
from marshmallow import ValidationError
from werkzeug.security import generate_password_hash

from extensions import db
from models import Role, User
from models.meeting import Meeting

BASE_URL = "/api/meetings"


def _post_meeting(client, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(BASE_URL, json=payload, headers=headers)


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


def _get_meeting(app, meeting_id):
    with app.app_context():
        return db.session.get(Meeting, meeting_id)


def test_meetings_post_teacher_creates_meeting_success(client, app, teacher_token, student_token):
    teacher_jwt, teacher_id = teacher_token
    _, student_id = student_token

    payload = {
        "meeting_name": "PTM Discussion",
        "scheduled_at": "2027-01-20T10:30:00",
        "participant_id": student_id,
        "meeting_link": "https://meet.google.com/ptm-test",
        "duration_minutes": 30,
    }
    response = _post_meeting(client, payload, token=teacher_jwt)

    assert response.status_code == 201
    assert response.get_json()["message"] == "Meeting created successfully"

    with app.app_context():
        meeting = Meeting.query.order_by(Meeting.id.desc()).first()
        assert meeting is not None
        assert meeting.meeting_name == "PTM Discussion"
        assert meeting.organizer_id == teacher_id
        assert meeting.participant_id == student_id
        assert meeting.duration_minutes == 30
        assert meeting.meeting_link == "https://meet.google.com/ptm-test"
        assert meeting.status == "scheduled"


def test_meetings_post_teacher_default_duration_is_15(client, app, teacher_token, student_token):
    teacher_jwt, _ = teacher_token
    _, student_id = student_token

    payload = {
        "meeting_name": "Default Duration Meeting",
        "scheduled_at": "2027-01-20T11:30:00",
        "participant_id": student_id,
    }
    response = _post_meeting(client, payload, token=teacher_jwt)

    assert response.status_code == 201

    with app.app_context():
        meeting = Meeting.query.order_by(Meeting.id.desc()).first()
        assert meeting is not None
        assert meeting.duration_minutes == 15


def test_meetings_post_teacher_invalid_participant_returns_404(client, teacher_token):
    teacher_jwt, _ = teacher_token

    payload = {
        "meeting_name": "Missing Participant",
        "scheduled_at": "2027-01-20T12:30:00",
        "participant_id": 99999,
    }
    response = _post_meeting(client, payload, token=teacher_jwt)

    assert response.status_code == 404


def test_meetings_post_missing_required_field_raises_validation_error(client, teacher_token, student_token):
    teacher_jwt, _ = teacher_token
    _, student_id = student_token

    with pytest.raises(ValidationError):
        _post_meeting(
            client,
            {
                "scheduled_at": "2027-01-20T12:30:00",
                "participant_id": student_id,
            },
            token=teacher_jwt,
        )


def test_meetings_post_invalid_duration_raises_validation_error(client, teacher_token, student_token):
    teacher_jwt, _ = teacher_token
    _, student_id = student_token

    with pytest.raises(ValidationError):
        _post_meeting(
            client,
            {
                "meeting_name": "Bad Duration",
                "scheduled_at": "2027-01-20T13:30:00",
                "participant_id": student_id,
                "duration_minutes": 0,
            },
            token=teacher_jwt,
        )


def test_meetings_post_student_forbidden(client, student_token):
    student_jwt, _ = student_token

    response = _post_meeting(
        client,
        {
            "meeting_name": "Student Not Allowed",
            "scheduled_at": "2027-01-20T14:30:00",
            "participant_id": 1,
        },
        token=student_jwt,
    )

    assert response.status_code == 403


def test_meetings_post_parent_forbidden(client, parent_token):
    parent_jwt, _ = parent_token

    response = _post_meeting(
        client,
        {
            "meeting_name": "Parent Not Allowed",
            "scheduled_at": "2027-01-20T15:30:00",
            "participant_id": 1,
        },
        token=parent_jwt,
    )

    assert response.status_code == 403


def test_meetings_post_unauthenticated_returns_401(client):
    response = _post_meeting(
        client,
        {
            "meeting_name": "No Token",
            "scheduled_at": "2027-01-20T16:30:00",
            "participant_id": 1,
        },
        token=None,
    )

    assert response.status_code == 401
