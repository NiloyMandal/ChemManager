import uuid

from flask_jwt_extended import create_access_token
from werkzeug.security import generate_password_hash

from extensions import db
from models import Role, User
from models.schedule import WeeklySchedule

BASE_URL = "/api/schedule"


def _get_schedule(client, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(BASE_URL, headers=headers)


def _create_user_with_token(app, *, role_name, class_id=None):
    with app.app_context():
        role = Role.query.filter_by(name=role_name).first()
        suffix = uuid.uuid4().hex[:8]
        user = User(
            name=f"{role_name.title()} {suffix}",
            email=f"{role_name}-{suffix}@study.com",
            password_hash=generate_password_hash("Pass12345"),
            role=role,
            class_id=class_id,
        )
        db.session.add(user)
        db.session.flush()
        token = create_access_token(identity=str(user.id), additional_claims={"role": role_name})
        db.session.commit()
        return token, user.id


def _create_schedule_entry(
    app,
    *,
    day,
    time_start,
    subject,
    batch=None,
    time_end=None,
    teacher=None,
    room=None,
):
    with app.app_context():
        entry = WeeklySchedule(
            day=day,
            time_start=time_start,
            time_end=time_end,
            subject=subject,
            batch=batch,
            teacher=teacher,
            room=room,
        )
        db.session.add(entry)
        db.session.commit()
        return entry.id


def test_schedule_get_teacher_sees_all_entries(client, app, teacher_token):
    teacher_jwt, _ = teacher_token

    _create_schedule_entry(app, day="Monday", time_start="09:00", subject="General", batch=None)
    _create_schedule_entry(app, day="Tuesday", time_start="10:00", subject="All", batch="All Batches")
    _create_schedule_entry(app, day="Wednesday", time_start="11:00", subject="Class", batch="JEE Advanced Batch 1")

    response = _get_schedule(client, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert len(body) == 3


def test_schedule_get_student_with_class_sees_own_all_and_global(client, app, student_token):
    student_jwt, _ = student_token

    _create_schedule_entry(app, day="Monday", time_start="09:00", subject="Own Batch", batch="JEE Advanced Batch 1")
    _create_schedule_entry(app, day="Tuesday", time_start="10:00", subject="All Batch", batch="All Batches")
    _create_schedule_entry(app, day="Wednesday", time_start="11:00", subject="Global", batch=None)
    _create_schedule_entry(app, day="Thursday", time_start="12:00", subject="Other Batch", batch="Different Batch")

    response = _get_schedule(client, token=student_jwt)

    assert response.status_code == 200
    subjects = {item["subject"] for item in response.get_json()}
    assert subjects == {"Own Batch", "All Batch", "Global"}


def test_schedule_get_student_without_class_sees_only_all_and_global(client, app):
    student_jwt, _ = _create_user_with_token(app, role_name="student", class_id=None)

    _create_schedule_entry(app, day="Monday", time_start="09:00", subject="Class Scoped", batch="JEE Advanced Batch 1")
    _create_schedule_entry(app, day="Tuesday", time_start="10:00", subject="All Batch", batch="All Batches")
    _create_schedule_entry(app, day="Wednesday", time_start="11:00", subject="Global", batch=None)

    response = _get_schedule(client, token=student_jwt)

    assert response.status_code == 200
    subjects = {item["subject"] for item in response.get_json()}
    assert subjects == {"All Batch", "Global"}


def test_schedule_get_parent_with_child_sees_child_all_and_global(client, app, parent_token):
    parent_jwt, _ = parent_token

    _create_schedule_entry(app, day="Monday", time_start="09:00", subject="Child Batch", batch="JEE Advanced Batch 1")
    _create_schedule_entry(app, day="Tuesday", time_start="10:00", subject="All Batch", batch="All Batches")
    _create_schedule_entry(app, day="Wednesday", time_start="11:00", subject="Global", batch=None)
    _create_schedule_entry(app, day="Thursday", time_start="12:00", subject="Other Batch", batch="Another Batch")

    response = _get_schedule(client, token=parent_jwt)

    assert response.status_code == 200
    subjects = {item["subject"] for item in response.get_json()}
    assert subjects == {"Child Batch", "All Batch", "Global"}


def test_schedule_get_parent_without_children_sees_only_all_and_global(client, app):
    parent_jwt, _ = _create_user_with_token(app, role_name="parent")

    _create_schedule_entry(app, day="Monday", time_start="09:00", subject="Child Batch", batch="JEE Advanced Batch 1")
    _create_schedule_entry(app, day="Tuesday", time_start="10:00", subject="All Batch", batch="All Batches")
    _create_schedule_entry(app, day="Wednesday", time_start="11:00", subject="Global", batch=None)

    response = _get_schedule(client, token=parent_jwt)

    assert response.status_code == 200
    subjects = {item["subject"] for item in response.get_json()}
    assert subjects == {"All Batch", "Global"}


def test_schedule_get_results_ordered_by_day_then_start_time(client, app, teacher_token):
    teacher_jwt, _ = teacher_token

    _create_schedule_entry(app, day="Wednesday", time_start="11:00", subject="W")
    _create_schedule_entry(app, day="Monday", time_start="12:00", subject="M2")
    _create_schedule_entry(app, day="Monday", time_start="09:00", subject="M1")
    _create_schedule_entry(app, day="Tuesday", time_start="10:00", subject="T")

    response = _get_schedule(client, token=teacher_jwt)

    assert response.status_code == 200
    ordered = [(item["day"], item["time_start"], item["subject"]) for item in response.get_json()]
    assert ordered == [
        ("Monday", "09:00", "M1"),
        ("Monday", "12:00", "M2"),
        ("Tuesday", "10:00", "T"),
        ("Wednesday", "11:00", "W"),
    ]
