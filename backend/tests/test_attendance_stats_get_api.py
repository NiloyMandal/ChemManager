from datetime import datetime, timedelta, timezone

from extensions import db
from models import CoachingClass, Role, User
from models.attendance import Attendance, AttendanceSession

BASE_URL = "/api/attendance/stats"


def _get_attendance_stats(client, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(BASE_URL, headers=headers)


def _create_student(app, *, class_id, name, email):
    with app.app_context():
        role = Role.query.filter_by(name="student").first()
        user = User(
            name=name,
            email=email,
            password_hash="hashed",
            role=role,
            class_id=class_id,
        )
        db.session.add(user)
        db.session.commit()
        return user.id


def _create_class(app, class_name):
    with app.app_context():
        cc = CoachingClass(class_name=class_name)
        db.session.add(cc)
        db.session.commit()
        return cc.id


def _create_session(app, *, class_id, session_date, otp):
    with app.app_context():
        now = datetime.now(timezone.utc)
        session = AttendanceSession(
            class_id=class_id,
            session_date=session_date,
            start_time=now,
            expiry_time=now + timedelta(minutes=10),
            otp=otp,
            is_active=False,
        )
        db.session.add(session)
        db.session.commit()
        return session.id


def _add_present(app, *, student_id, session_id, day):
    with app.app_context():
        rec = Attendance(
            student_id=student_id,
            session_id=session_id,
            date=day,
            status="present",
        )
        db.session.add(rec)
        db.session.commit()


def test_attendance_stats_teacher_no_sessions_returns_zeroes(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_attendance_stats(client, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json() == {
        "average_attendance_percent": 0,
        "total_sessions": 0,
    }


def test_attendance_stats_teacher_computes_average_and_total_sessions(client, app, teacher_token, sample_class):
    teacher_jwt, _ = teacher_token

    s1 = _create_student(app, class_id=sample_class, name="S1", email="s1-stats@study.com")
    s2 = _create_student(app, class_id=sample_class, name="S2", email="s2-stats@study.com")

    d1 = datetime(2027, 4, 5, tzinfo=timezone.utc).date()
    d2 = datetime(2027, 4, 6, tzinfo=timezone.utc).date()
    session_1 = _create_session(app, class_id=sample_class, session_date=d1, otp=111111)
    session_2 = _create_session(app, class_id=sample_class, session_date=d2, otp=222222)

    _add_present(app, student_id=s1, session_id=session_1, day=d1)  # 1/2 => 50%
    _add_present(app, student_id=s1, session_id=session_2, day=d2)  # 2/2 => 100%
    _add_present(app, student_id=s2, session_id=session_2, day=d2)

    response = _get_attendance_stats(client, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["total_sessions"] == 2
    assert body["average_attendance_percent"] == 75


def test_attendance_stats_ignores_sessions_with_no_enrolled_students_for_average(client, app, teacher_token, sample_class):
    teacher_jwt, _ = teacher_token

    d1 = datetime(2027, 5, 1, tzinfo=timezone.utc).date()
    d2 = datetime(2027, 5, 2, tzinfo=timezone.utc).date()

    class_without_students = _create_class(app, "Empty Batch")

    s1 = _create_student(app, class_id=sample_class, name="Stats A", email="stats-a@study.com")
    _create_student(app, class_id=sample_class, name="Stats B", email="stats-b@study.com")

    session_with_students = _create_session(app, class_id=sample_class, session_date=d1, otp=333333)
    _create_session(app, class_id=class_without_students, session_date=d2, otp=444444)

    _add_present(app, student_id=s1, session_id=session_with_students, day=d1)  # 1/2 => 50%

    response = _get_attendance_stats(client, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["total_sessions"] == 2
    assert body["average_attendance_percent"] == 50


def test_attendance_stats_student_forbidden(client, student_token):
    student_jwt, _ = student_token

    response = _get_attendance_stats(client, token=student_jwt)

    assert response.status_code == 403


def test_attendance_stats_parent_forbidden(client, parent_token):
    parent_jwt, _ = parent_token

    response = _get_attendance_stats(client, token=parent_jwt)

    assert response.status_code == 403


def test_attendance_stats_unauthenticated_returns_401(client):
    response = _get_attendance_stats(client, token=None)

    assert response.status_code == 401
