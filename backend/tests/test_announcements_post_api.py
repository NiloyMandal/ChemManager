
import json

import pytest
from marshmallow import ValidationError

from extensions import db
from models import Announcement
from models.coaching_class import CoachingClass

BASE_URL = "/api/announcements"
COMMON_HEADERS = {"Content-Type": "application/json"}

def _post_announcement(client, payload, token=None):
    headers = dict(COMMON_HEADERS)
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(BASE_URL, data=json.dumps(payload), headers=headers)


def _create_class(app, class_name):
    with app.app_context():
        coaching_class = CoachingClass(class_name=class_name)
        db.session.add(coaching_class)
        db.session.commit()
        return coaching_class.id


def _latest_announcement(app):
    with app.app_context():
        return Announcement.query.order_by(Announcement.id.desc()).first()


def test_announcements_post_teacher_success_global(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token

    response = _post_announcement(
        client,
        {"title": "Global Update", "body": "Exam schedule released"},
        token=teacher_jwt,
    )

    assert response.status_code == 201
    body = response.get_json()
    assert body["title"] == "Global Update"
    assert body["body"] == "Exam schedule released"
    assert body["batch_id"] is None
    assert body["created_by"] == teacher_id

    created = _latest_announcement(app)
    assert created is not None
    assert created.title == "Global Update"


def test_announcements_post_teacher_success_batch_specific(client, app, teacher_token):
    teacher_jwt, _ = teacher_token
    class_id = _create_class(app, "Batch A")

    response = _post_announcement(
        client,
        {"title": "Batch Notice", "body": "Class test tomorrow", "batch_id": class_id},
        token=teacher_jwt,
    )

    assert response.status_code == 201
    body = response.get_json()
    assert body["title"] == "Batch Notice"
    assert body["batch_id"] == class_id
    assert body["batch_name"] == "Batch A"


def test_announcements_post_teacher_batch_not_found_returns_404(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _post_announcement(
        client,
        {"title": "Bad Batch", "body": "Invalid", "batch_id": 999999},
        token=teacher_jwt,
    )

    assert response.status_code == 404
    assert "Batch not found" in response.get_json()["message"]


def test_announcements_post_student_forbidden(client, student_token):
    student_jwt, _ = student_token

    response = _post_announcement(
        client,
        {"title": "Student post", "body": "Should fail"},
        token=student_jwt,
    )

    assert response.status_code == 403
    assert response.get_json()["message"] == "Only teachers can create announcements"


def test_announcements_post_parent_forbidden(client, parent_token):
    parent_jwt, _ = parent_token

    response = _post_announcement(
        client,
        {"title": "Parent post", "body": "Should fail"},
        token=parent_jwt,
    )

    assert response.status_code == 403
    assert response.get_json()["message"] == "Only teachers can create announcements"


def test_announcements_post_missing_title_raises_validation_error(client, teacher_token):
    teacher_jwt, _ = teacher_token

    with pytest.raises(ValidationError) as exc:
        _post_announcement(
            client,
            {"body": "No title"},
            token=teacher_jwt,
        )

    assert "title" in exc.value.messages