from datetime import datetime
from urllib import response

from api import meeting as meeting_api
from models.meeting import Meeting, TutorAvailability

from extensions import db

BASE_URL = "/api/meetings/book"

def _post_book_meeting(client, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(BASE_URL, json=payload, headers=headers)


def _create_slot(app, *, tutor_id, available_from, available_to, is_booked=False):
    with app.app_context():
        slot = TutorAvailability(
            tutor_id=tutor_id,
            available_from=available_from,
            available_to=available_to,
            is_booked=is_booked,
        )
        db.session.add(slot)
        db.session.commit()
        return slot.id
    

def test_meetings_book_empty_meeting_link(client, app, parent_token, teacher_token):
    parent_jwt, _ = parent_token
    _, teacher_id = teacher_token

    slot_id = _create_slot(
        app,
        tutor_id=teacher_id,
        available_from=datetime.fromisoformat("2027-01-20T14:00:00"),
        available_to=datetime.fromisoformat("2027-01-20T14:30:00"),
    )

    response = _post_book_meeting(
        client,
        {
            "slot_id": slot_id,
            "meeting_name": "Parent-Teacher Meeting",
            "meeting_link": "",  # invalid for fields.Url
        },
        token=parent_jwt,
    )

    assert response.status_code == 400
    assert response.get_json()["message"] == "Validation error"

def test_meetings_book_student_books_slot_success(client, app, student_token, teacher_token):
    student_jwt, student_id = student_token
    _, teacher_id = teacher_token

    slot_id = _create_slot(
        app,
        tutor_id=teacher_id,
        available_from=datetime.fromisoformat("2027-01-20T09:00:00"),
        available_to=datetime.fromisoformat("2027-01-20T09:30:00"),
        is_booked=False,
    )

    response = _post_book_meeting(
        client,
        {
            "slot_id": slot_id,
            "meeting_name": "Parent-Teacher Connect",
            "meeting_link": "https://meet.google.com/book-test",
        },
        token=student_jwt,
    )

    assert response.status_code == 201
    assert response.get_json()["message"] == "Meeting booked successfully"

    with app.app_context():
        slot = db.session.get(TutorAvailability, slot_id)
        assert slot.is_booked is True

        meeting = Meeting.query.order_by(Meeting.id.desc()).first()
        assert meeting is not None
        assert meeting.meeting_name == "Parent-Teacher Connect"
        assert meeting.organizer_id == student_id
        assert meeting.participant_id == teacher_id
        assert meeting.meeting_link == "https://meet.google.com/book-test"
        assert meeting.status == "scheduled"
        assert meeting.duration_minutes == 30


def test_meetings_book_parent_books_slot_success(client, app, parent_token, teacher_token):
    parent_jwt, parent_id = parent_token
    _, teacher_id = teacher_token

    slot_id = _create_slot(
        app,
        tutor_id=teacher_id,
        available_from=datetime.fromisoformat("2027-01-20T10:00:00"),
        available_to=datetime.fromisoformat("2027-01-20T10:20:00"),
    )

    response = _post_book_meeting(
        client,
        {
            "slot_id": slot_id,
            "meeting_name": "Parent Meeting",
        },
        token=parent_jwt,
    )

    assert response.status_code == 201

    with app.app_context():
        meeting = Meeting.query.order_by(Meeting.id.desc()).first()
        assert meeting.organizer_id == parent_id
        assert meeting.participant_id == teacher_id
        assert meeting.duration_minutes == 20


def test_meetings_book_missing_slot_id_returns_400(client, student_token):
    student_jwt, _ = student_token

    response = _post_book_meeting(
        client,
        {
            "meeting_name": "Missing Slot",
        },
        token=student_jwt,
    )

    assert response.status_code == 400


def test_meetings_book_missing_meeting_name_returns_400(client, student_token, teacher_token, app):
    student_jwt, _ = student_token
    _, teacher_id = teacher_token

    slot_id = _create_slot(
        app,
        tutor_id=teacher_id,
        available_from=datetime.fromisoformat("2027-01-20T11:00:00"),
        available_to=datetime.fromisoformat("2027-01-20T11:30:00"),
    )

    response = _post_book_meeting(
        client,
        {
            "slot_id": slot_id,
        },
        token=student_jwt,
    )

    assert response.status_code == 400


def test_meetings_book_invalid_slot_id_returns_400(client, student_token):
    student_jwt, _ = student_token

    response = _post_book_meeting(
        client,
        {
            "slot_id": 99999,
            "meeting_name": "Invalid Slot",
        },
        token=student_jwt,
    )

    assert response.status_code == 400


def test_meetings_book_already_booked_slot_returns_400(client, app, student_token, teacher_token):
    student_jwt, _ = student_token
    _, teacher_id = teacher_token

    slot_id = _create_slot(
        app,
        tutor_id=teacher_id,
        available_from=datetime.fromisoformat("2027-01-20T12:00:00"),
        available_to=datetime.fromisoformat("2027-01-20T12:30:00"),
        is_booked=True,
    )

    response = _post_book_meeting(
        client,
        {
            "slot_id": slot_id,
            "meeting_name": "Booked Slot",
        },
        token=student_jwt,
    )

    assert response.status_code == 400


def test_meetings_book_teacher_can_book_slot(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token

    slot_id = _create_slot(
        app,
        tutor_id=teacher_id,
        available_from=datetime.fromisoformat("2027-01-20T13:00:00"),
        available_to=datetime.fromisoformat("2027-01-20T13:15:00"),
    )

    response = _post_book_meeting(
        client,
        {
            "slot_id": slot_id,
            "meeting_name": "Tutor Self Book",
        },
        token=teacher_jwt,
    )

    assert response.status_code == 201


def test_meetings_book_unauthenticated_returns_401(client):
    response = _post_book_meeting(
        client,
        {
            "slot_id": 1,
            "meeting_name": "No Token",
        },
        token=None,
    )

    assert response.status_code == 401


def test_meetings_book_succeeds_when_notification_enqueue_fails(
    client,
    app,
    student_token,
    teacher_token,
    monkeypatch,
):
    student_jwt, student_id = student_token
    _, teacher_id = teacher_token

    slot_id = _create_slot(
        app,
        tutor_id=teacher_id,
        available_from=datetime.fromisoformat("2027-01-20T15:00:00"),
        available_to=datetime.fromisoformat("2027-01-20T15:30:00"),
    )

    def _raise_enqueue_error(*args, **kwargs):
        raise RuntimeError("broker unavailable")

    monkeypatch.setattr(meeting_api.send_meeting_notification_email, "delay", _raise_enqueue_error)

    response = _post_book_meeting(
        client,
        {
            "slot_id": slot_id,
            "meeting_name": "Notification Failure Resilience",
        },
        token=student_jwt,
    )

    assert response.status_code == 201
    assert response.get_json()["message"] == "Meeting booked successfully"

    with app.app_context():
        slot = db.session.get(TutorAvailability, slot_id)
        assert slot.is_booked is True

        meeting = Meeting.query.order_by(Meeting.id.desc()).first()
        assert meeting is not None
        assert meeting.organizer_id == student_id
        assert meeting.participant_id == teacher_id
