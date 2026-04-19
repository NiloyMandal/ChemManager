import uuid
from datetime import datetime, timedelta, timezone

from werkzeug.security import generate_password_hash

from extensions import db
from models import Role, User
from models.attendance import Attendance, AttendanceSession

BASE_URL = "/api/attendance/session"


def _close_session(client, session_id, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.put(f"{BASE_URL}/{session_id}/close", headers=headers)


def _create_attendance_session(app, *, class_id, otp=123456, is_active=True):
    with app.app_context():
        now = datetime.now(timezone.utc)
        session = AttendanceSession(
            class_id=class_id,
            session_date=now.date(),
            start_time=now,
            expiry_time=now + timedelta(minutes=10),
            otp=otp,
            is_active=is_active,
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


def _mark_present(app, *, student_id, session_id):
    with app.app_context():
        session = db.session.get(AttendanceSession, session_id)
        record = Attendance(
            student_id=student_id,
            session_id=session_id,
            date=session.session_date,
            status="present",
        )
        db.session.add(record)
        db.session.commit()


def test_attendance_session_close_teacher_marks_absentees_and_closes_session(client, app, teacher_token, sample_class):
    teacher_jwt, _ = teacher_token

    session_id = _create_attendance_session(app, class_id=sample_class, otp=111111)
    s1 = _create_student(app, class_id=sample_class, name="Student One")
    _create_student(app, class_id=sample_class, name="Student Two")
    _create_student(app, class_id=sample_class, name="Student Three")

    _mark_present(app, student_id=s1, session_id=session_id)

    response = _close_session(client, session_id, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["message"] == "Session closed"
    assert body["present_count"] == 1
    assert body["absent_count"] == 2

    with app.app_context():
        session = db.session.get(AttendanceSession, session_id)
        assert session.is_active is False

        records = Attendance.query.filter_by(session_id=session_id).all()
        assert len(records) == 3
        present = [r for r in records if r.status == "present"]
        absent = [r for r in records if r.status == "absent"]
        assert len(present) == 1
        assert len(absent) == 2


def test_attendance_session_close_teacher_when_all_present(client, app, teacher_token, sample_class):
    teacher_jwt, _ = teacher_token

    session_id = _create_attendance_session(app, class_id=sample_class, otp=222222)
    s1 = _create_student(app, class_id=sample_class, name="Alpha")
    s2 = _create_student(app, class_id=sample_class, name="Beta")

    _mark_present(app, student_id=s1, session_id=session_id)
    _mark_present(app, student_id=s2, session_id=session_id)

    response = _close_session(client, session_id, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["present_count"] == 2
    assert body["absent_count"] == 0


def test_attendance_session_close_teacher_with_no_enrolled_students(client, app, teacher_token, sample_class):
    teacher_jwt, _ = teacher_token

    session_id = _create_attendance_session(app, class_id=sample_class, otp=333333)

    response = _close_session(client, session_id, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["present_count"] == 0
    assert body["absent_count"] == 0


def test_attendance_session_close_nonexistent_returns_404(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _close_session(client, 99999, token=teacher_jwt)

    assert response.status_code == 404


def test_attendance_session_close_student_forbidden(client, app, student_token, sample_class):
    student_jwt, _ = student_token
    session_id = _create_attendance_session(app, class_id=sample_class, otp=444444)

    response = _close_session(client, session_id, token=student_jwt)

    assert response.status_code == 403


def test_attendance_session_close_parent_forbidden(client, app, parent_token, sample_class):
    parent_jwt, _ = parent_token
    session_id = _create_attendance_session(app, class_id=sample_class, otp=555555)

    response = _close_session(client, session_id, token=parent_jwt)

    assert response.status_code == 403


def test_attendance_session_close_unauthenticated_returns_401(client):
    response = _close_session(client, 1, token=None)

    assert response.status_code == 401
