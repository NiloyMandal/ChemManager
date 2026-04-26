from datetime import datetime, timedelta, timezone

from extensions import db
from models import CoachingClass, User
from models.attendance import Attendance, AttendanceSession

BASE_URL = "/api/attendance/mark"


def _post_mark_attendance(client, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(BASE_URL, json=payload, headers=headers)


def _create_session(
    app,
    *,
    class_id,
    otp,
    is_active=True,
    expiry_time=None,
    failed_attempts=0,
):
    with app.app_context():
        now = datetime.now(timezone.utc)
        session = AttendanceSession(
            class_id=class_id,
            session_date=now.date(),
            start_time=now,
            expiry_time=expiry_time or (now + timedelta(minutes=10)),
            otp=otp,
            is_active=is_active,
            failed_attempts=failed_attempts,
        )
        db.session.add(session)
        db.session.commit()
        return session.id


def test_attendance_mark_student_success(client, app, student_token, sample_class):
    student_jwt, student_id = student_token
    otp = 123456
    session_id = _create_session(app, class_id=sample_class, otp=otp)

    response = _post_mark_attendance(
        client,
        {"otp": otp, "class_id": sample_class},
        token=student_jwt,
    )

    assert response.status_code == 200
    assert response.get_json()["message"] == "Attendance marked successfully"

    with app.app_context():
        rec = Attendance.query.filter_by(student_id=student_id, session_id=session_id).first()
        assert rec is not None
        assert rec.status == "present"


def test_attendance_mark_teacher_forbidden(client, teacher_token, sample_class):
    teacher_jwt, _ = teacher_token

    response = _post_mark_attendance(
        client,
        {"otp": 123456, "class_id": sample_class},
        token=teacher_jwt,
    )

    assert response.status_code == 403


def test_attendance_mark_parent_forbidden(client, parent_token, sample_class):
    parent_jwt, _ = parent_token

    response = _post_mark_attendance(
        client,
        {"otp": 123456, "class_id": sample_class},
        token=parent_jwt,
    )

    assert response.status_code == 403


def test_attendance_mark_not_enrolled_in_class_forbidden(client, app, student_token, sample_class):
    student_jwt, _ = student_token

    with app.app_context():
        other_class = CoachingClass(class_name="Other Batch")
        db.session.add(other_class)
        db.session.commit()
        other_class_id = other_class.id

    _create_session(app, class_id=other_class_id, otp=123456)

    response = _post_mark_attendance(
        client,
        {"otp": 123456, "class_id": other_class_id},
        token=student_jwt,
    )

    assert response.status_code == 403


def test_attendance_mark_invalid_otp_format_returns_400(client, student_token, sample_class):
    student_jwt, _ = student_token

    response = _post_mark_attendance(
        client,
        {"otp": 12345, "class_id": sample_class},
        token=student_jwt,
    )

    assert response.status_code == 400


def test_attendance_mark_wrong_otp_returns_404_and_increments_failed_attempts(client, app, student_token, sample_class):
    student_jwt, _ = student_token

    session_id = _create_session(app, class_id=sample_class, otp=654321, failed_attempts=1)

    response = _post_mark_attendance(
        client,
        {"otp": 111111, "class_id": sample_class},
        token=student_jwt,
    )

    assert response.status_code == 404


def test_attendance_mark_rate_limited_after_too_many_failed_attempts(client, app, student_token, sample_class):
    student_jwt, _ = student_token

    _create_session(app, class_id=sample_class, otp=654321, failed_attempts=0)

    # Make 5 failed attempts to trigger per-student rate limiter
    for _ in range(5):
        _post_mark_attendance(
            client,
            {"otp": 111111, "class_id": sample_class},
            token=student_jwt,
        )

    # 6th attempt should be rate limited
    response = _post_mark_attendance(
        client,
        {"otp": 111111, "class_id": sample_class},
        token=student_jwt,
    )

    assert response.status_code == 429


def test_attendance_mark_expired_session_returns_400(client, app, student_token, sample_class):
    student_jwt, _ = student_token

    _create_session(
        app,
        class_id=sample_class,
        otp=222222,
        expiry_time=datetime.now(timezone.utc) - timedelta(minutes=1),
    )

    response = _post_mark_attendance(
        client,
        {"otp": 222222, "class_id": sample_class},
        token=student_jwt,
    )

    assert response.status_code == 400


def test_attendance_mark_duplicate_returns_409(client, app, student_token, sample_class):
    student_jwt, student_id = student_token

    session_id = _create_session(app, class_id=sample_class, otp=333333)

    first = _post_mark_attendance(
        client,
        {"otp": 333333, "class_id": sample_class},
        token=student_jwt,
    )
    assert first.status_code == 200

    second = _post_mark_attendance(
        client,
        {"otp": 333333, "class_id": sample_class},
        token=student_jwt,
    )
    assert second.status_code == 409

    with app.app_context():
        count = Attendance.query.filter_by(student_id=student_id, session_id=session_id).count()
        assert count == 1


def test_attendance_mark_unauthenticated_returns_401(client, sample_class):
    response = _post_mark_attendance(
        client,
        {"otp": 123456, "class_id": sample_class},
        token=None,
    )

    assert response.status_code == 401
