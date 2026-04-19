import uuid
from datetime import date, datetime, timedelta, timezone

from werkzeug.security import generate_password_hash

from extensions import db
from models import CoachingClass, Role, User
from models.attendance import Attendance, AttendanceSession

BASE_URL = "/api/attendance/my-calendar"


def _get_my_calendar(client, *, month=None, year=None, class_id=None, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"

    params = []
    if month is not None:
        params.append(f"month={month}")
    if year is not None:
        params.append(f"year={year}")
    if class_id is not None:
        params.append(f"class_id={class_id}")

    query = "&".join(params)
    url = BASE_URL if not query else f"{BASE_URL}?{query}"
    return client.get(url, headers=headers)


def _create_student(app, *, class_id=None, name="Student", email_prefix="student-extra"):
    with app.app_context():
        role = Role.query.filter_by(name="student").first()
        suffix = uuid.uuid4().hex[:8]
        user = User(
            name=name,
            email=f"{email_prefix}-{suffix}@study.com",
            password_hash=generate_password_hash("Pass12345"),
            role=role,
            class_id=class_id,
        )
        db.session.add(user)
        db.session.commit()
        return user.id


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


def _add_attendance(app, *, student_id, session_id, day, status):
    with app.app_context():
        rec = Attendance(
            student_id=student_id,
            session_id=session_id,
            date=day,
            status=status,
        )
        db.session.add(rec)
        db.session.commit()


def test_attendance_my_calendar_student_gets_day_status_and_summary(client, app, student_token, sample_class):
    student_jwt, student_id = student_token

    month = 4
    year = 2026
    d1 = date(year, month, 5)
    d2 = date(year, month, 12)

    s1 = _create_session(app, class_id=sample_class, session_date=d1, otp=111111)
    _create_session(app, class_id=sample_class, session_date=d2, otp=222222)

    _add_attendance(app, student_id=student_id, session_id=s1, day=d1, status="present")

    response = _get_my_calendar(client, month=month, year=year, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["class_id"] == sample_class
    assert body["class_name"] == "JEE Advanced Batch 1"
    assert body["month"] == month
    assert body["year"] == year

    day_map = {item["date"]: item["status"] for item in body["days"]}
    assert day_map["2026-04-05"] == "present"
    assert day_map["2026-04-12"] == "absent"
    assert day_map["2026-04-01"] == "no_session"

    summary = body["summary"]
    assert summary["total_sessions"] == 2
    assert summary["present"] == 1
    assert summary["absent"] == 1
    assert summary["percentage"] == 50


def test_attendance_my_calendar_student_with_no_sessions_gets_zero_summary(client, student_token):
    student_jwt, _ = student_token

    response = _get_my_calendar(client, month=4, year=2027, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["summary"]["total_sessions"] == 0
    assert body["summary"]["present"] == 0
    assert body["summary"]["absent"] == 0
    assert body["summary"]["percentage"] == 0


def test_attendance_my_calendar_explicit_matching_class_id_allowed(client, student_token, sample_class):
    student_jwt, _ = student_token

    response = _get_my_calendar(client, month=4, year=2027, class_id=sample_class, token=student_jwt)

    assert response.status_code == 200


def test_attendance_my_calendar_different_class_id_forbidden(client, app, student_token):
    student_jwt, _ = student_token

    with app.app_context():
        other = CoachingClass(class_name="Other Batch")
        db.session.add(other)
        db.session.commit()
        other_class_id = other.id

    response = _get_my_calendar(client, month=4, year=2027, class_id=other_class_id, token=student_jwt)

    assert response.status_code == 403


def test_attendance_my_calendar_student_without_class_returns_400(client, app):
    student_id = _create_student(app, class_id=None, name="No Class")

    from flask_jwt_extended import create_access_token
    with app.app_context():
        token = create_access_token(identity=str(student_id), additional_claims={"role": "student"})

    response = _get_my_calendar(client, month=4, year=2027, token=token)

    assert response.status_code == 400


def test_attendance_my_calendar_missing_query_params_returns_400(client, student_token):
    student_jwt, _ = student_token

    response = _get_my_calendar(client, month=4, token=student_jwt)

    assert response.status_code == 400


def test_attendance_my_calendar_teacher_forbidden(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_my_calendar(client, month=4, year=2027, token=teacher_jwt)

    assert response.status_code == 403


def test_attendance_my_calendar_parent_forbidden(client, parent_token):
    parent_jwt, _ = parent_token

    response = _get_my_calendar(client, month=4, year=2027, token=parent_jwt)

    assert response.status_code == 403


def test_attendance_my_calendar_unauthenticated_returns_401(client):
    response = _get_my_calendar(client, month=4, year=2027, token=None)

    assert response.status_code == 401
