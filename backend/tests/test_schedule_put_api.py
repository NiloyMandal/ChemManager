import uuid

from flask_jwt_extended import create_access_token
from werkzeug.security import generate_password_hash

from extensions import db
from models import Role, User
from models.schedule import WeeklySchedule

BASE_URL = "/api/schedule"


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


def _create_schedule_entry(app, *, day, time_start, subject, batch=None, time_end=None, teacher=None, room=None):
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


def _put_schedule(client, entry_id, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.put(f"{BASE_URL}/{entry_id}", json=payload, headers=headers)


def _get_entry_from_db(app, entry_id):
    with app.app_context():
        return db.session.get(WeeklySchedule, entry_id)


def test_schedule_put_teacher_updates_single_field(client, app, teacher_token):
    """Teacher updates a single field (subject)."""
    teacher_jwt, _ = teacher_token

    entry_id = _create_schedule_entry(app, day="Monday", time_start="09:00", subject="Old Subject")

    payload = {"subject": "New Subject"}
    response = _put_schedule(client, entry_id, payload, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["subject"] == "New Subject"
    assert body["day"] == "Monday"
    assert body["time_start"] == "09:00"

    entry = _get_entry_from_db(app, entry_id)
    assert entry.subject == "New Subject"


def test_schedule_put_teacher_updates_multiple_fields(client, app, teacher_token):
    """Teacher updates multiple fields simultaneously."""
    teacher_jwt, _ = teacher_token

    entry_id = _create_schedule_entry(
        app, day="Monday", time_start="09:00", time_end="10:00", subject="Math", batch="Batch A"
    )

    payload = {
        "subject": "Advanced Math",
        "batch": "Batch B",
        "teacher": "Dr. Smith",
        "room": "Lab 5",
    }
    response = _put_schedule(client, entry_id, payload, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["subject"] == "Advanced Math"
    assert body["batch"] == "Batch B"
    assert body["teacher"] == "Dr. Smith"
    assert body["room"] == "Lab 5"
    assert body["day"] == "Monday"
    assert body["time_start"] == "09:00"


def test_schedule_put_teacher_updates_day(client, app, teacher_token):
    """Teacher updates the day field."""
    teacher_jwt, _ = teacher_token

    entry_id = _create_schedule_entry(app, day="Monday", time_start="09:00", subject="Math")

    payload = {"day": "Wednesday"}
    response = _put_schedule(client, entry_id, payload, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["day"] == "Wednesday"

    entry = _get_entry_from_db(app, entry_id)
    assert entry.day == "Wednesday"


def test_schedule_put_teacher_updates_time_fields(client, app, teacher_token):
    """Teacher updates time_start and time_end."""
    teacher_jwt, _ = teacher_token

    entry_id = _create_schedule_entry(
        app, day="Tuesday", time_start="09:00", time_end="10:00", subject="Physics"
    )

    payload = {"time_start": "14:00", "time_end": "15:30"}
    response = _put_schedule(client, entry_id, payload, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["time_start"] == "14:00"
    assert body["time_end"] == "15:30"


def test_schedule_put_invalid_day_rejected(client, app, teacher_token):
    """PUT with invalid day is rejected."""
    teacher_jwt, _ = teacher_token

    entry_id = _create_schedule_entry(app, day="Monday", time_start="09:00", subject="Math")

    payload = {"day": "InvalidDay"}
    response = _put_schedule(client, entry_id, payload, token=teacher_jwt)

    assert response.status_code == 400

    entry = _get_entry_from_db(app, entry_id)
    assert entry.day == "Monday"


def test_schedule_put_nonexistent_entry_returns_404(client, app, teacher_token):
    """PUT to non-existent entry returns 404."""
    teacher_jwt, _ = teacher_token

    payload = {"subject": "New Subject"}
    response = _put_schedule(client, 99999, payload, token=teacher_jwt)

    assert response.status_code == 404


def test_schedule_put_student_forbidden(client, app, student_token):
    """Student attempting to update schedule entry is forbidden."""
    student_jwt, _ = student_token

    entry_id = _create_schedule_entry(app, day="Monday", time_start="09:00", subject="Math")

    payload = {"subject": "Updated"}
    response = _put_schedule(client, entry_id, payload, token=student_jwt)

    assert response.status_code == 403

    entry = _get_entry_from_db(app, entry_id)
    assert entry.subject == "Math"


def test_schedule_put_parent_forbidden(client, app, parent_token):
    """Parent attempting to update schedule entry is forbidden."""
    parent_jwt, _ = parent_token

    entry_id = _create_schedule_entry(app, day="Monday", time_start="09:00", subject="Math")

    payload = {"subject": "Updated"}
    response = _put_schedule(client, entry_id, payload, token=parent_jwt)

    assert response.status_code == 403

    entry = _get_entry_from_db(app, entry_id)
    assert entry.subject == "Math"


def test_schedule_put_no_token_forbidden(client, app):
    """PUT without token is forbidden."""
    entry_id = _create_schedule_entry(app, day="Monday", time_start="09:00", subject="Math")

    payload = {"subject": "Updated"}
    response = _put_schedule(client, entry_id, payload, token=None)

    assert response.status_code == 401

    entry = _get_entry_from_db(app, entry_id)
    assert entry.subject == "Math"
