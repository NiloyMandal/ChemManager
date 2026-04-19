from datetime import date, datetime, timezone

from extensions import db
from models import Role, User
from models.attendance import Attendance, AttendanceSession

BASE_URL = "/api/attendance/calendar"


def _get_attendance_calendar(client, *, class_id=None, month=None, year=None, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"

    params = []
    if class_id is not None:
        params.append(f"class_id={class_id}")
    if month is not None:
        params.append(f"month={month}")
    if year is not None:
        params.append(f"year={year}")

    query = "&".join(params)
    url = BASE_URL if not query else f"{BASE_URL}?{query}"
    return client.get(url, headers=headers)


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


def _create_session(app, *, class_id, session_date, otp):
    with app.app_context():
        now = datetime.now(timezone.utc)
        session = AttendanceSession(
            class_id=class_id,
            session_date=session_date,
            start_time=now,
            expiry_time=now,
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


def test_attendance_calendar_teacher_gets_month_calendar_with_session_stats(client, app, teacher_token, sample_class):
    teacher_jwt, _ = teacher_token

    month = 4
    year = 2027
    d1 = date(year, month, 5)
    d2 = date(year, month, 12)

    s1 = _create_session(app, class_id=sample_class, session_date=d1, otp=111111)
    s2 = _create_session(app, class_id=sample_class, session_date=d2, otp=222222)

    st1 = _create_student(app, class_id=sample_class, name="S1", email="s1@study.com")
    st2 = _create_student(app, class_id=sample_class, name="S2", email="s2@study.com")
    _create_student(app, class_id=sample_class, name="S3", email="s3@study.com")

    _add_attendance(app, student_id=st1, session_id=s1, day=d1, status="present")
    _add_attendance(app, student_id=st2, session_id=s1, day=d1, status="present")
    _add_attendance(app, student_id=st1, session_id=s2, day=d2, status="absent")

    response = _get_attendance_calendar(
        client,
        class_id=sample_class,
        month=month,
        year=year,
        token=teacher_jwt,
    )

    assert response.status_code == 200
    body = response.get_json()
    assert body["class_id"] == sample_class
    assert body["class_name"] == "JEE Advanced Batch 1"
    assert body["month"] == month
    assert body["year"] == year
    assert body["total_enrolled"] == 3
    assert len(body["days"]) == 30

    day_map = {item["date"]: item for item in body["days"]}
    assert day_map["2027-04-05"]["has_session"] is True
    assert day_map["2027-04-05"]["session_id"] == s1
    assert day_map["2027-04-05"]["total_students"] == 3
    assert day_map["2027-04-05"]["present_count"] == 2

    assert day_map["2027-04-12"]["has_session"] is True
    assert day_map["2027-04-12"]["session_id"] == s2
    assert day_map["2027-04-12"]["present_count"] == 0

    assert day_map["2027-04-01"]["has_session"] is False


def test_attendance_calendar_teacher_nonexistent_class_returns_404(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_attendance_calendar(
        client,
        class_id=99999,
        month=4,
        year=2027,
        token=teacher_jwt,
    )

    assert response.status_code == 404


def test_attendance_calendar_missing_query_params_returns_400(client, teacher_token, sample_class):
    teacher_jwt, _ = teacher_token

    response = _get_attendance_calendar(
        client,
        class_id=sample_class,
        month=4,
        token=teacher_jwt,
    )

    assert response.status_code == 400


def test_attendance_calendar_invalid_month_returns_400(client, teacher_token, sample_class):
    teacher_jwt, _ = teacher_token

    response = _get_attendance_calendar(
        client,
        class_id=sample_class,
        month=13,
        year=2027,
        token=teacher_jwt,
    )

    assert response.status_code == 400


def test_attendance_calendar_student_forbidden(client, student_token, sample_class):
    student_jwt, _ = student_token

    response = _get_attendance_calendar(
        client,
        class_id=sample_class,
        month=4,
        year=2027,
        token=student_jwt,
    )

    assert response.status_code == 403


def test_attendance_calendar_parent_forbidden(client, parent_token, sample_class):
    parent_jwt, _ = parent_token

    response = _get_attendance_calendar(
        client,
        class_id=sample_class,
        month=4,
        year=2027,
        token=parent_jwt,
    )

    assert response.status_code == 403


def test_attendance_calendar_unauthenticated_returns_401(client, sample_class):
    response = _get_attendance_calendar(
        client,
        class_id=sample_class,
        month=4,
        year=2027,
        token=None,
    )

    assert response.status_code == 401
