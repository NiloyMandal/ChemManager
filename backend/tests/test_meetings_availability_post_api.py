import pytest

from models.meeting import TutorAvailability

from extensions import db

BASE_URL = "/api/meetings/availability"


def _post_availability(client, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(BASE_URL, json=payload, headers=headers)


def test_meetings_availability_post_teacher_success(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token

    payload = {
        "available_from": "2027-01-20T09:00:00",
        "available_to": "2027-01-20T09:30:00",
    }
    response = _post_availability(client, payload, token=teacher_jwt)

    assert response.status_code == 201
    assert response.get_json()["message"] == "Availability slot created successfully"

    with app.app_context():
        slot = TutorAvailability.query.order_by(TutorAvailability.id.desc()).first()
        assert slot is not None
        assert slot.tutor_id == teacher_id
        assert slot.is_booked is False


def test_meetings_availability_post_missing_available_from_returns_400(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _post_availability(
        client,
        {
            "available_to": "2027-01-20T09:30:00",
        },
        token=teacher_jwt,
    )

    assert response.status_code == 400


def test_meetings_availability_post_missing_available_to_returns_400(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _post_availability(
        client,
        {
            "available_from": "2027-01-20T09:00:00",
        },
        token=teacher_jwt,
    )

    assert response.status_code == 400


def test_meetings_availability_post_from_after_to_returns_400(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _post_availability(
        client,
        {
            "available_from": "2027-01-20T10:00:00",
            "available_to": "2027-01-20T09:00:00",
        },
        token=teacher_jwt,
    )

    assert response.status_code == 400


def test_meetings_availability_post_invalid_datetime_raises_value_error(client, teacher_token):
    teacher_jwt, _ = teacher_token

    with pytest.raises(ValueError):
        _post_availability(
            client,
            {
                "available_from": "invalid-datetime",
                "available_to": "2027-01-20T09:30:00",
            },
            token=teacher_jwt,
        )


def test_meetings_availability_post_student_forbidden(client, student_token):
    student_jwt, _ = student_token

    response = _post_availability(
        client,
        {
            "available_from": "2027-01-20T09:00:00",
            "available_to": "2027-01-20T09:30:00",
        },
        token=student_jwt,
    )

    assert response.status_code == 403


def test_meetings_availability_post_parent_forbidden(client, parent_token):
    parent_jwt, _ = parent_token

    response = _post_availability(
        client,
        {
            "available_from": "2027-01-20T09:00:00",
            "available_to": "2027-01-20T09:30:00",
        },
        token=parent_jwt,
    )

    assert response.status_code == 403


def test_meetings_availability_post_unauthenticated_returns_401(client):
    response = _post_availability(
        client,
        {
            "available_from": "2027-01-20T09:00:00",
            "available_to": "2027-01-20T09:30:00",
        },
        token=None,
    )

    assert response.status_code == 401
