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


def _post_schedule(client, payload, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(BASE_URL, json=payload, headers=headers)


def _get_schedule_from_db(app, entry_id):
    with app.app_context():
        return db.session.get(WeeklySchedule, entry_id)


def test_schedule_post_teacher_creates_basic_entry(client, app, teacher_token):
    """Teacher creates schedule with required fields only."""
    teacher_jwt, _ = teacher_token

    payload = {
        "day": "Monday",
        "time_start": "09:00",
        "subject": "Mathematics",
    }
    response = _post_schedule(client, payload, token=teacher_jwt)

    assert response.status_code == 201
    body = response.get_json()
    assert body["day"] == "Monday"
    assert body["time_start"] == "09:00"
    assert body["subject"] == "Mathematics"
    assert body["time_end"] is None
    assert body["batch"] is None
    assert body["teacher"] is None
    assert body["room"] is None
    assert body["meeting_link"] is None
    assert "id" in body
    assert "created_at" in body

    entry = _get_schedule_from_db(app, body["id"])
    assert entry is not None
    assert entry.day == "Monday"
    assert entry.time_start == "09:00"
    assert entry.subject == "Mathematics"


def test_schedule_post_teacher_creates_with_all_optional_fields(client, app, teacher_token):
    """Teacher creates schedule with all optional fields provided."""
    teacher_jwt, _ = teacher_token

    payload = {
        "day": "Wednesday",
        "time_start": "14:30",
        "time_end": "15:30",
        "subject": "Physics",
        "batch": "JEE Advanced Batch 1",
        "teacher": "Dr. Smith",
        "room": "Lab 3",
        "meeting_link": "https://meet.google.com/abc-def-ghi",
    }
    response = _post_schedule(client, payload, token=teacher_jwt)

    assert response.status_code == 201
    body = response.get_json()
    assert body["day"] == "Wednesday"
    assert body["time_start"] == "14:30"
    assert body["time_end"] == "15:30"
    assert body["subject"] == "Physics"
    assert body["batch"] == "JEE Advanced Batch 1"
    assert body["teacher"] == "Dr. Smith"
    assert body["room"] == "Lab 3"
    assert body["meeting_link"] == "https://meet.google.com/abc-def-ghi"

    entry = _get_schedule_from_db(app, body["id"])
    assert entry.batch == "JEE Advanced Batch 1"
    assert entry.teacher == "Dr. Smith"
    assert entry.room == "Lab 3"
    assert entry.meeting_link == "https://meet.google.com/abc-def-ghi"

def test_schedule_post_teacher_with_start_and_end_time(client, app, teacher_token):
    """Teacher creates schedule with valid start and end times."""
    teacher_jwt, _ = teacher_token

    payload = {
        "day": "Friday",
        "time_start": "10:00",
        "time_end": "11:30",
        "subject": "Chemistry",
    }
    response = _post_schedule(client, payload, token=teacher_jwt)

    assert response.status_code == 201
    body = response.get_json()
    assert body["time_start"] == "10:00"
    assert body["time_end"] == "11:30"


def test_schedule_post_invalid_day_rejected(client, app, teacher_token):
    """POST with invalid day name is rejected."""
    teacher_jwt, _ = teacher_token

    payload = {
        "day": "Funday",
        "time_start": "09:00",
        "subject": "Mathematics",
    }
    response = _post_schedule(client, payload, token=teacher_jwt)

    assert response.status_code == 400


def test_schedule_post_invalid_time_start_format_rejected(client, app, teacher_token):
    """POST with invalid time_start format is rejected."""
    teacher_jwt, _ = teacher_token

    payload = {
        "day": "Monday",
        "time_start": "9:00 AM",
        "subject": "Mathematics",
    }
    response = _post_schedule(client, payload, token=teacher_jwt)

    assert response.status_code == 400


def test_schedule_post_invalid_time_end_format_rejected(client, app, teacher_token):
    """POST with invalid time_end format is rejected."""
    teacher_jwt, _ = teacher_token

    payload = {
        "day": "Monday",
        "time_start": "09:00",
        "time_end": "1030",
        "subject": "Mathematics",
    }
    response = _post_schedule(client, payload, token=teacher_jwt)

    assert response.status_code == 400


def test_schedule_post_time_end_before_time_start_rejected(client, app, teacher_token):
    """POST with time_end <= time_start is rejected by schema validation."""
    teacher_jwt, _ = teacher_token

    payload = {
        "day": "Monday",
        "time_start": "14:00",
        "time_end": "10:00",
        "subject": "Mathematics",
    }
    response = _post_schedule(client, payload, token=teacher_jwt)

    assert response.status_code == 400


def test_schedule_post_time_end_equal_time_start_rejected(client, app, teacher_token):
    """POST with time_end == time_start is rejected by schema validation."""
    teacher_jwt, _ = teacher_token

    payload = {
        "day": "Tuesday",
        "time_start": "15:00",
        "time_end": "15:00",
        "subject": "English",
    }
    response = _post_schedule(client, payload, token=teacher_jwt)

    assert response.status_code == 400


def test_schedule_post_missing_day_rejected(client, app, teacher_token):
    """POST without day field is rejected."""
    teacher_jwt, _ = teacher_token

    payload = {
        "time_start": "09:00",
        "subject": "Mathematics",
    }
    response = _post_schedule(client, payload, token=teacher_jwt)

    assert response.status_code == 400


def test_schedule_post_missing_time_start_rejected(client, app, teacher_token):
    """POST without time_start field is rejected."""
    teacher_jwt, _ = teacher_token

    payload = {
        "day": "Monday",
        "subject": "Mathematics",
    }
    response = _post_schedule(client, payload, token=teacher_jwt)

    assert response.status_code == 400

def test_schedule_post_missing_subject_rejected(client, app, teacher_token):
    """POST without subject field is rejected."""
    teacher_jwt, _ = teacher_token

    payload = {
        "day": "Monday",
        "time_start": "09:00",
    }
    response = _post_schedule(client, payload, token=teacher_jwt)

    assert response.status_code == 400


def test_schedule_post_subject_too_long_rejected(client, app, teacher_token):
    """POST with subject > 120 chars is rejected."""
    teacher_jwt, _ = teacher_token

    long_subject = "M" * 121

    payload = {
        "day": "Monday",
        "time_start": "09:00",
        "subject": long_subject,
    }
    response = _post_schedule(client, payload, token=teacher_jwt)

    assert response.status_code == 400


def test_schedule_post_subject_empty_rejected(client, app, teacher_token):
    """POST with empty subject is rejected."""
    teacher_jwt, _ = teacher_token

    payload = {
        "day": "Monday",
        "time_start": "09:00",
        "subject": "",
    }
    response = _post_schedule(client, payload, token=teacher_jwt)

    assert response.status_code == 400


def test_schedule_post_student_forbidden(client, app, student_token):
    """Student attempting to create schedule is forbidden."""
    student_jwt, _ = student_token

    payload = {
        "day": "Monday",
        "time_start": "09:00",
        "subject": "Mathematics",
    }
    response = _post_schedule(client, payload, token=student_jwt)

    assert response.status_code == 403


def test_schedule_post_parent_forbidden(client, app, parent_token):
    """Parent attempting to create schedule is forbidden."""
    parent_jwt, _ = parent_token

    payload = {
        "day": "Monday",
        "time_start": "09:00",
        "subject": "Mathematics",
    }
    response = _post_schedule(client, payload, token=parent_jwt)

    assert response.status_code == 403


def test_schedule_post_no_token_forbidden(client, app):
    """POST without token is forbidden."""
    payload = {
        "day": "Monday",
        "time_start": "09:00",
        "subject": "Mathematics",
    }
    response = _post_schedule(client, payload, token=None)

    assert response.status_code == 401


def test_schedule_post_all_days_valid(client, app, teacher_token):
    """Teacher can create schedule entries for all valid days."""
    teacher_jwt, _ = teacher_token

    valid_days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    
    for day in valid_days:
        payload = {
            "day": day,
            "time_start": "09:00",
            "subject": f"Subject on {day}",
        }
        response = _post_schedule(client, payload, token=teacher_jwt)
        assert response.status_code == 201, f"Failed for day {day}"

    with app.app_context():
        count = db.session.query(WeeklySchedule).count()
        assert count >= 6


def test_schedule_post_response_includes_created_at(client, app, teacher_token):
    """POST response includes created_at timestamp."""
    teacher_jwt, _ = teacher_token

    payload = {
        "day": "Monday",
        "time_start": "09:00",
        "subject": "Mathematics",
    }
    response = _post_schedule(client, payload, token=teacher_jwt)

    assert response.status_code == 201
    body = response.get_json()
    assert "created_at" in body
    assert body["created_at"] is not None


def test_schedule_post_response_includes_id(client, app, teacher_token):
    """POST response includes the created entry ID."""
    teacher_jwt, _ = teacher_token

    payload = {
        "day": "Tuesday",
        "time_start": "10:00",
        "subject": "Physics",
    }
    response = _post_schedule(client, payload, token=teacher_jwt)

    assert response.status_code == 201
    body = response.get_json()
    assert "id" in body
    assert isinstance(body["id"], int)
    assert body["id"] > 0

    entry = _get_schedule_from_db(app, body["id"])
    assert entry is not None
