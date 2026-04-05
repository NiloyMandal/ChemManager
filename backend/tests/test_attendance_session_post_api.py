from datetime import datetime, timezone

import pytest
from marshmallow import ValidationError

from extensions import db
from models.attendance import AttendanceSession

BASE_URL = "/api/attendance/session"


def _post_attendance_session(client, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(BASE_URL, json=payload, headers=headers)


def test_attendance_session_post_teacher_creates_session_success(client, app, teacher_token, sample_class):
    teacher_jwt, _ = teacher_token

    response = _post_attendance_session(client, {"class_id": sample_class}, token=teacher_jwt)

    assert response.status_code == 201
    body = response.get_json()
    assert body["message"] == "Session created"
    assert isinstance(body["session_id"], int)
    assert isinstance(body["otp"], int)
    assert 100000 <= body["otp"] <= 999999
    assert body["expiry_time"] is not None

    with app.app_context():
        session = db.session.get(AttendanceSession, body["session_id"])
        assert session is not None
        assert session.class_id == sample_class
        assert session.is_active is True
        assert session.otp == body["otp"]
        assert session.failed_attempts == 0

        now = datetime.now(timezone.utc)
        expiry = session.expiry_time
        if expiry.tzinfo is None:
            expiry = expiry.replace(tzinfo=timezone.utc)
        minutes_to_expiry = (expiry - now).total_seconds() / 60
        assert 9 <= minutes_to_expiry <= 11


def test_attendance_session_post_missing_class_id_raises_validation_error(client, teacher_token):
    teacher_jwt, _ = teacher_token

    with pytest.raises(ValidationError):
        _post_attendance_session(client, {}, token=teacher_jwt)


def test_attendance_session_post_student_forbidden(client, student_token, sample_class):
    student_jwt, _ = student_token

    response = _post_attendance_session(client, {"class_id": sample_class}, token=student_jwt)

    assert response.status_code == 403


def test_attendance_session_post_parent_forbidden(client, parent_token, sample_class):
    parent_jwt, _ = parent_token

    response = _post_attendance_session(client, {"class_id": sample_class}, token=parent_jwt)

    assert response.status_code == 403
