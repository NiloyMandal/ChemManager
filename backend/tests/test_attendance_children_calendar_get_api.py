import uuid
from datetime import date, datetime, timedelta, timezone

from werkzeug.security import generate_password_hash

from extensions import db
from models import Role, User
from models.attendance import Attendance, AttendanceSession

BASE_URL = "/api/attendance/children-calendar"


def _get_children_calendar(client, *, month=None, year=None, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"

    params = []
    if month is not None:
        params.append(f"month={month}")
    if year is not None:
        params.append(f"year={year}")

    query = "&".join(params)
    url = BASE_URL if not query else f"{BASE_URL}?{query}"
    return client.get(url, headers=headers)


def _create_child(app, *, parent_id, name, class_id=None):
    with app.app_context():
        role = Role.query.filter_by(name="student").first()
        suffix = uuid.uuid4().hex[:8]
        child = User(
            name=name,
            email=f"{name.lower().replace(' ', '-')}-{suffix}@study.com",
            password_hash=generate_password_hash("Pass12345"),
            role=role,
            class_id=class_id,
            parent_id=parent_id,
        )
        db.session.add(child)
        db.session.commit()
        return child.id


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


def test_attendance_children_calendar_parent_gets_children_month_data(client, app, parent_token):
    parent_jwt, parent_id = parent_token

    with app.app_context():
        child = User.query.filter_by(parent_id=parent_id).first()
        child_id = child.id
        child_name = child.name
        class_id = child.class_id

    month = 4
    year = 2027
    d1 = date(year, month, 5)
    d2 = date(year, month, 12)

    s1 = _create_session(app, class_id=class_id, session_date=d1, otp=111111)
    _create_session(app, class_id=class_id, session_date=d2, otp=222222)

    _add_attendance(app, student_id=child_id, session_id=s1, day=d1, status="present")

    response = _get_children_calendar(client, month=month, year=year, token=parent_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert "children" in body
    assert len(body["children"]) == 1

    row = body["children"][0]
    assert row["student_id"] == child_id
    assert row["student_name"] == child_name
    assert row["class_name"] == "JEE Advanced Batch 1"

    day_map = {item["date"]: item["status"] for item in row["days"]}
    assert day_map["2027-04-05"] == "present"
    assert day_map["2027-04-12"] == "absent"
    assert day_map["2027-04-01"] == "no_session"

    summary = row["summary"]
    assert summary["total_sessions"] == 2
    assert summary["present"] == 1
    assert summary["absent"] == 1
    assert summary["percentage"] == 50


def test_attendance_children_calendar_parent_with_no_children_returns_empty_list(client, app):
    from tests.conftest import _make_user

    tag = uuid.uuid4().hex[:8]
    parent_jwt, _ = _make_user(
        app,
        name="No Child Parent",
        email=f"parent-nokids-{tag}@study.com",
        password="ParentPass123",
        role_name="parent",
    )

    # This endpoint returns early for no-children parents, even without month/year.
    response = _get_children_calendar(client, token=parent_jwt)

    assert response.status_code == 200
    assert response.get_json() == {"children": []}


def test_attendance_children_calendar_includes_child_without_class(client, app, parent_token):
    parent_jwt, parent_id = parent_token

    _create_child(app, parent_id=parent_id, name="No Class Child", class_id=None)

    response = _get_children_calendar(client, month=4, year=2027, token=parent_jwt)

    assert response.status_code == 200
    body = response.get_json()
    rows = [c for c in body["children"] if c["student_name"] == "No Class Child"]
    assert len(rows) == 1
    row = rows[0]
    assert row["class_name"] == ""
    assert row["days"] == []
    assert row["summary"] == {"total_sessions": 0, "present": 0, "absent": 0, "percentage": 0}


def test_attendance_children_calendar_missing_query_params_returns_400_when_children_exist(client, parent_token):
    parent_jwt, _ = parent_token

    response = _get_children_calendar(client, token=parent_jwt)

    assert response.status_code == 400


def test_attendance_children_calendar_invalid_month_returns_400(client, parent_token):
    parent_jwt, _ = parent_token

    response = _get_children_calendar(client, month=13, year=2027, token=parent_jwt)

    assert response.status_code == 400


def test_attendance_children_calendar_student_forbidden(client, student_token):
    student_jwt, _ = student_token

    response = _get_children_calendar(client, month=4, year=2027, token=student_jwt)

    assert response.status_code == 403


def test_attendance_children_calendar_teacher_forbidden(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_children_calendar(client, month=4, year=2027, token=teacher_jwt)

    assert response.status_code == 403


def test_attendance_children_calendar_unauthenticated_returns_401(client):
    response = _get_children_calendar(client, month=4, year=2027, token=None)

    assert response.status_code == 401
