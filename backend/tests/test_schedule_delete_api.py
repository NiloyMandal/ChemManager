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


def _delete_schedule(client, entry_id, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.delete(f"{BASE_URL}/{entry_id}", headers=headers)


def _entry_exists_in_db(app, entry_id):
    with app.app_context():
        return db.session.get(WeeklySchedule, entry_id) is not None


def test_schedule_delete_teacher_successfully_deletes_entry(client, app, teacher_token):
    """Teacher successfully deletes a schedule entry."""
    teacher_jwt, _ = teacher_token

    entry_id = _create_schedule_entry(app, day="Monday", time_start="09:00", subject="Mathematics")
    assert _entry_exists_in_db(app, entry_id)

    response = _delete_schedule(client, entry_id, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["message"] == "Schedule entry deleted"

    assert not _entry_exists_in_db(app, entry_id)


def test_schedule_delete_removes_entry_from_database(client, app, teacher_token):
    """Deletion actually removes the entry from database."""
    teacher_jwt, _ = teacher_token

    entry_id = _create_schedule_entry(
        app, day="Wednesday", time_start="14:00", subject="Physics", batch="JEE Advanced Batch 1"
    )
    
    with app.app_context():
        db_entry_before = db.session.get(WeeklySchedule, entry_id)
        assert db_entry_before is not None

    response = _delete_schedule(client, entry_id, token=teacher_jwt)
    assert response.status_code == 200

    with app.app_context():
        db_entry_after = db.session.get(WeeklySchedule, entry_id)
        assert db_entry_after is None


def test_schedule_delete_multiple_entries(client, app, teacher_token):
    """Teacher can delete multiple schedule entries sequentially."""
    teacher_jwt, _ = teacher_token

    entry_id_1 = _create_schedule_entry(app, day="Monday", time_start="09:00", subject="Math")
    entry_id_2 = _create_schedule_entry(app, day="Tuesday", time_start="10:00", subject="Physics")
    entry_id_3 = _create_schedule_entry(app, day="Wednesday", time_start="11:00", subject="Chemistry")

    response_1 = _delete_schedule(client, entry_id_1, token=teacher_jwt)
    assert response_1.status_code == 200

    response_2 = _delete_schedule(client, entry_id_2, token=teacher_jwt)
    assert response_2.status_code == 200

    response_3 = _delete_schedule(client, entry_id_3, token=teacher_jwt)
    assert response_3.status_code == 200

    assert not _entry_exists_in_db(app, entry_id_1)
    assert not _entry_exists_in_db(app, entry_id_2)
    assert not _entry_exists_in_db(app, entry_id_3)


def test_schedule_delete_nonexistent_entry_returns_404(client, app, teacher_token):
    """DELETE of non-existent entry returns 404."""
    teacher_jwt, _ = teacher_token

    response = _delete_schedule(client, 99999, token=teacher_jwt)

    assert response.status_code == 404


def test_schedule_delete_already_deleted_entry_returns_404(client, app, teacher_token):
    """DELETE of already-deleted entry returns 404 on second attempt."""
    teacher_jwt, _ = teacher_token

    entry_id = _create_schedule_entry(app, day="Monday", time_start="09:00", subject="Mathematics")

    response_1 = _delete_schedule(client, entry_id, token=teacher_jwt)
    assert response_1.status_code == 200

    response_2 = _delete_schedule(client, entry_id, token=teacher_jwt)
    assert response_2.status_code == 404


def test_schedule_delete_student_forbidden(client, app, student_token):
    """Student attempting to delete schedule entry is forbidden."""
    student_jwt, _ = student_token

    entry_id = _create_schedule_entry(app, day="Monday", time_start="09:00", subject="Mathematics")

    response = _delete_schedule(client, entry_id, token=student_jwt)

    assert response.status_code == 403
    assert _entry_exists_in_db(app, entry_id)


def test_schedule_delete_parent_forbidden(client, app, parent_token):
    """Parent attempting to delete schedule entry is forbidden."""
    parent_jwt, _ = parent_token

    entry_id = _create_schedule_entry(app, day="Monday", time_start="09:00", subject="Mathematics")

    response = _delete_schedule(client, entry_id, token=parent_jwt)

    assert response.status_code == 403
    assert _entry_exists_in_db(app, entry_id)


def test_schedule_delete_no_token_forbidden(client, app):
    """DELETE without token is forbidden."""
    entry_id = _create_schedule_entry(app, day="Monday", time_start="09:00", subject="Mathematics")

    response = _delete_schedule(client, entry_id, token=None)

    assert response.status_code == 401
    assert _entry_exists_in_db(app, entry_id)


def test_schedule_delete_with_all_optional_fields(client, app, teacher_token):
    """Delete entry that has all optional fields populated."""
    teacher_jwt, _ = teacher_token

    entry_id = _create_schedule_entry(
        app,
        day="Friday",
        time_start="10:00",
        time_end="11:30",
        subject="Chemistry",
        batch="JEE Advanced Batch 1",
        teacher="Dr. Smith",
        room="Lab 3",
    )

    response = _delete_schedule(client, entry_id, token=teacher_jwt)

    assert response.status_code == 200
    assert not _entry_exists_in_db(app, entry_id)


def test_schedule_delete_entry_minimal_fields(client, app, teacher_token):
    """Delete entry with only required fields."""
    teacher_jwt, _ = teacher_token

    entry_id = _create_schedule_entry(app, day="Tuesday", time_start="13:00", subject="English")

    response = _delete_schedule(client, entry_id, token=teacher_jwt)

    assert response.status_code == 200
    assert not _entry_exists_in_db(app, entry_id)


def test_schedule_delete_preserves_other_entries(client, app, teacher_token):
    """Deleting one entry preserves all other entries."""
    teacher_jwt, _ = teacher_token

    entry_id_1 = _create_schedule_entry(app, day="Monday", time_start="09:00", subject="Math")
    entry_id_2 = _create_schedule_entry(app, day="Tuesday", time_start="10:00", subject="Physics")
    entry_id_3 = _create_schedule_entry(app, day="Wednesday", time_start="11:00", subject="Chemistry")

    response = _delete_schedule(client, entry_id_2, token=teacher_jwt)
    assert response.status_code == 200

    assert _entry_exists_in_db(app, entry_id_1)
    assert not _entry_exists_in_db(app, entry_id_2)
    assert _entry_exists_in_db(app, entry_id_3)


def test_schedule_delete_response_format(client, app, teacher_token):
    """DELETE response has correct format with message field."""
    teacher_jwt, _ = teacher_token

    entry_id = _create_schedule_entry(app, day="Monday", time_start="09:00", subject="Mathematics")

    response = _delete_schedule(client, entry_id, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert isinstance(body, dict)
    assert "message" in body
    assert body["message"] == "Schedule entry deleted"
