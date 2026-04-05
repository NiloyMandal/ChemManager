import uuid
from datetime import datetime, timedelta, timezone

from werkzeug.security import generate_password_hash

from extensions import db
from models import Role, User
from models.attendance import Attendance, AttendanceSession

BASE_URL = "/api/attendance/session"


def _get_attendance_session(client, session_id, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(f"{BASE_URL}/{session_id}", headers=headers)


def _create_attendance_session(app, *, class_id, otp=123456):
    with app.app_context():
        now = datetime.now(timezone.utc)
        session = AttendanceSession(
            class_id=class_id,
            session_date=now.date(),
            start_time=now,
            expiry_time=now + timedelta(minutes=10),
            otp=otp,
            is_active=True,
        )
        db.session.add(session)
        db.session.commit()
        return session.id


def _create_student(app, *, class_id, name):
    with app.app_context():
        role = Role.query.filter_by(name="student").first()
        suffix = uuid.uuid4().hex[:8]
        user = User(
            name=name,
            email=f"{name.lower().replace(' ', '-')}-{suffix}@study.com",
            password_hash=generate_password_hash("Pass12345"),
            role=role,
            class_id=class_id,
        )
        db.session.add(user)
        db.session.commit()
        return user.id


def _add_attendance_record(app, *, student_id, session_id, status):
    with app.app_context():
        session = db.session.get(AttendanceSession, session_id)
        record = Attendance(
            student_id=student_id,
            session_id=session_id,
            date=session.session_date,
            status=status,
        )
        db.session.add(record)
        db.session.commit()


def test_attendance_session_get_teacher_returns_attendance_records(client, app, teacher_token, sample_class):
    teacher_jwt, _ = teacher_token

    session_id = _create_attendance_session(app, class_id=sample_class, otp=111111)
    student_1_id = _create_student(app, class_id=sample_class, name="Alpha Student")
    student_2_id = _create_student(app, class_id=sample_class, name="Beta Student")

    _add_attendance_record(app, student_id=student_1_id, session_id=session_id, status="present")
    _add_attendance_record(app, student_id=student_2_id, session_id=session_id, status="absent")

    response = _get_attendance_session(client, session_id, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["session_id"] == session_id
    assert len(body["attendance"]) == 2

    rows = {row["student_id"]: row for row in body["attendance"]}
    assert rows[student_1_id]["student_name"] == "Alpha Student"
    assert rows[student_1_id]["status"] == "present"
    assert rows[student_2_id]["student_name"] == "Beta Student"
    assert rows[student_2_id]["status"] == "absent"


def test_attendance_session_get_teacher_returns_empty_attendance_when_no_records(client, app, teacher_token, sample_class):
    teacher_jwt, _ = teacher_token

    session_id = _create_attendance_session(app, class_id=sample_class, otp=222222)

    response = _get_attendance_session(client, session_id, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json() == {"session_id": session_id, "attendance": []}


def test_attendance_session_get_nonexistent_returns_404(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_attendance_session(client, 99999, token=teacher_jwt)

    assert response.status_code == 404


def test_attendance_session_get_student_forbidden(client, app, student_token, sample_class):
    student_jwt, _ = student_token
    session_id = _create_attendance_session(app, class_id=sample_class, otp=333333)

    response = _get_attendance_session(client, session_id, token=student_jwt)

    assert response.status_code == 403


def test_attendance_session_get_parent_forbidden(client, app, parent_token, sample_class):
    parent_jwt, _ = parent_token
    session_id = _create_attendance_session(app, class_id=sample_class, otp=444444)

    response = _get_attendance_session(client, session_id, token=parent_jwt)

    assert response.status_code == 403


def test_attendance_session_get_unauthenticated_returns_401(client):
    response = _get_attendance_session(client, 1, token=None)

    assert response.status_code == 401
