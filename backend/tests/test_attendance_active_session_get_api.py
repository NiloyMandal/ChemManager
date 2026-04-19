from datetime import datetime, timedelta, timezone

from extensions import db
from models import CoachingClass
from models.attendance import AttendanceSession

BASE_URL = "/api/attendance/active-session"


def _get_active_session(client, token=None, class_id=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"

    url = BASE_URL
    if class_id is not None:
        url = f"{BASE_URL}?class_id={class_id}"

    return client.get(url, headers=headers)


def _create_attendance_session(
    app,
    *,
    class_id,
    otp,
    is_active=True,
    start_time=None,
    expiry_time=None,
):
    with app.app_context():
        now = datetime.now(timezone.utc)
        session = AttendanceSession(
            class_id=class_id,
            session_date=now.date(),
            start_time=start_time or now,
            expiry_time=expiry_time or (now + timedelta(minutes=10)),
            otp=otp,
            is_active=is_active,
        )
        db.session.add(session)
        db.session.commit()
        return session.id


def test_attendance_active_session_teacher_gets_latest_active_session(client, app, teacher_token, sample_class):
    teacher_jwt, _ = teacher_token

    old_start = datetime.now(timezone.utc) - timedelta(minutes=20)
    new_start = datetime.now(timezone.utc) - timedelta(minutes=5)

    _create_attendance_session(app, class_id=sample_class, otp=111111, start_time=old_start)
    latest_id = _create_attendance_session(app, class_id=sample_class, otp=222222, start_time=new_start)

    response = _get_active_session(client, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["active_session"] is not None
    assert body["active_session"]["session_id"] == latest_id
    assert body["active_session"]["otp"] == 222222
    assert body["active_session"]["class_id"] == sample_class
    assert body["active_session"]["class_name"] == "JEE Advanced Batch 1"


def test_attendance_active_session_teacher_gets_none_when_no_active_session(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_active_session(client, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json() == {"active_session": None}


def test_attendance_active_session_class_filter_returns_matching_session(client, app, teacher_token, sample_class):
    teacher_jwt, _ = teacher_token

    with app.app_context():
        class_b = CoachingClass(class_name="JEE Advanced Batch 2")
        db.session.add(class_b)
        db.session.commit()
        class_b_id = class_b.id

    _create_attendance_session(app, class_id=sample_class, otp=123456)
    class_b_session_id = _create_attendance_session(app, class_id=class_b_id, otp=654321)

    response = _get_active_session(client, token=teacher_jwt, class_id=class_b_id)

    assert response.status_code == 200
    body = response.get_json()
    assert body["active_session"]["session_id"] == class_b_session_id
    assert body["active_session"]["class_id"] == class_b_id
    assert body["active_session"]["class_name"] == "JEE Advanced Batch 2"


def test_attendance_active_session_class_filter_no_match_returns_none(client, app, teacher_token, sample_class):
    teacher_jwt, _ = teacher_token

    with app.app_context():
        class_b = CoachingClass(class_name="JEE Advanced Batch 2")
        db.session.add(class_b)
        db.session.commit()
        class_b_id = class_b.id

    _create_attendance_session(app, class_id=sample_class, otp=999999)

    response = _get_active_session(client, token=teacher_jwt, class_id=class_b_id)

    assert response.status_code == 200
    assert response.get_json() == {"active_session": None}


def test_attendance_active_session_student_forbidden(client, student_token):
    student_jwt, _ = student_token

    response = _get_active_session(client, token=student_jwt)

    assert response.status_code == 403


def test_attendance_active_session_parent_forbidden(client, parent_token):
    parent_jwt, _ = parent_token

    response = _get_active_session(client, token=parent_jwt)

    assert response.status_code == 403


def test_attendance_active_session_unauthenticated_returns_401(client):
    response = _get_active_session(client, token=None)

    assert response.status_code == 401
