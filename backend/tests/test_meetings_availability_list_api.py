from datetime import datetime

from models.meeting import TutorAvailability

from extensions import db

BASE_URL = "/api/meetings/availability/list"


def _get_availability_list(client, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(BASE_URL, headers=headers)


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


def test_meetings_availability_list_teacher_sees_unbooked_slots_only(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token

    _create_slot(
        app,
        tutor_id=teacher_id,
        available_from=datetime.fromisoformat("2027-01-20T09:00:00"),
        available_to=datetime.fromisoformat("2027-01-20T09:30:00"),
        is_booked=False,
    )
    _create_slot(
        app,
        tutor_id=teacher_id,
        available_from=datetime.fromisoformat("2027-01-20T10:00:00"),
        available_to=datetime.fromisoformat("2027-01-20T10:30:00"),
        is_booked=True,
    )

    response = _get_availability_list(client, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert "available_slots" in body
    assert len(body["available_slots"]) == 1
    slot = body["available_slots"][0]
    assert slot["tutor_id"] == teacher_id
    assert slot["tutor_name"] == "Test Teacher"


def test_meetings_availability_list_student_can_view_unbooked_slots(client, app, student_token, teacher_token):
    student_jwt, _ = student_token
    _, teacher_id = teacher_token

    _create_slot(
        app,
        tutor_id=teacher_id,
        available_from=datetime.fromisoformat("2027-01-21T11:00:00"),
        available_to=datetime.fromisoformat("2027-01-21T11:30:00"),
        is_booked=False,
    )

    response = _get_availability_list(client, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert len(body["available_slots"]) == 1
    assert body["available_slots"][0]["tutor_id"] == teacher_id


def test_meetings_availability_list_parent_can_view_unbooked_slots(client, app, parent_token, teacher_token):
    parent_jwt, _ = parent_token
    _, teacher_id = teacher_token

    _create_slot(
        app,
        tutor_id=teacher_id,
        available_from=datetime.fromisoformat("2027-01-22T12:00:00"),
        available_to=datetime.fromisoformat("2027-01-22T12:30:00"),
        is_booked=False,
    )

    response = _get_availability_list(client, token=parent_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert len(body["available_slots"]) == 1
    assert body["available_slots"][0]["tutor_id"] == teacher_id


def test_meetings_availability_list_empty_when_no_unbooked_slots(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_availability_list(client, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json() == {"available_slots": []}


def test_meetings_availability_list_unauthenticated_returns_401(client):
    response = _get_availability_list(client, token=None)

    assert response.status_code == 401
