from datetime import datetime, timezone

from extensions import db
from models import CoachingClass
from models.schedule import WeeklySchedule

BASE_URL = "/api/attendance/today-schedule"


def _get_today_schedule(client, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(BASE_URL, headers=headers)


def _create_class(app, class_name):
    with app.app_context():
        cc = CoachingClass(class_name=class_name)
        db.session.add(cc)
        db.session.commit()
        return cc.id


def _create_schedule(app, *, day, subject, batch=None, time_start="09:00", time_end="10:00", teacher=None, room=None):
    with app.app_context():
        row = WeeklySchedule(
            day=day,
            subject=subject,
            batch=batch,
            time_start=time_start,
            time_end=time_end,
            teacher=teacher,
            room=room,
        )
        db.session.add(row)
        db.session.commit()
        return row.id


def test_attendance_today_schedule_teacher_gets_only_today_rows(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    today = datetime.now(timezone.utc).strftime("%A")

    _create_schedule(app, day=today, subject="Today Chemistry", batch="Batch A")
    _create_schedule(app, day="Monday" if today != "Monday" else "Tuesday", subject="Other Day", batch="Batch A")

    response = _get_today_schedule(client, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert "schedule" in body
    assert len(body["schedule"]) == 1
    assert body["schedule"][0]["subject"] == "Today Chemistry"


def test_attendance_today_schedule_maps_batch_to_class_id(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    today = datetime.now(timezone.utc).strftime("%A")

    class_name = "JEE Advanced Batch X"
    class_id = _create_class(app, class_name)
    _create_schedule(app, day=today, subject="Mapped Batch", batch=class_name)

    response = _get_today_schedule(client, token=teacher_jwt)

    assert response.status_code == 200
    row = response.get_json()["schedule"][0]
    assert row["batch"] == class_name
    assert row["class_id"] == class_id


def test_attendance_today_schedule_unmapped_batch_has_null_class_id(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    today = datetime.now(timezone.utc).strftime("%A")

    _create_schedule(app, day=today, subject="Unmapped Batch", batch="No Such Batch")

    response = _get_today_schedule(client, token=teacher_jwt)

    assert response.status_code == 200
    row = response.get_json()["schedule"][0]
    assert row["class_id"] is None


def test_attendance_today_schedule_no_rows_returns_empty_list(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_today_schedule(client, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json() == {"schedule": []}


def test_attendance_today_schedule_student_forbidden(client, student_token):
    student_jwt, _ = student_token

    response = _get_today_schedule(client, token=student_jwt)

    assert response.status_code == 403


def test_attendance_today_schedule_parent_forbidden(client, parent_token):
    parent_jwt, _ = parent_token

    response = _get_today_schedule(client, token=parent_jwt)

    assert response.status_code == 403


def test_attendance_today_schedule_unauthenticated_returns_401(client):
    response = _get_today_schedule(client, token=None)

    assert response.status_code == 401
