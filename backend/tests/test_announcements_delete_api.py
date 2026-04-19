"""Focused tests for DELETE /api/announcements/{ann_id}."""

from extensions import db
from models import Announcement

BASE_URL = "/api/announcements"


def _delete_announcement(client, ann_id, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.delete(f"{BASE_URL}/{ann_id}", headers=headers)


def _create_announcement(app, *, title, created_by, body="Announcement body", batch_id=None):
    with app.app_context():
        ann = Announcement(
            title=title,
            body=body,
            batch_id=batch_id,
            created_by=created_by,
        )
        db.session.add(ann)
        db.session.commit()
        return ann.id


def _announcement_exists(app, ann_id):
    with app.app_context():
        return db.session.get(Announcement, ann_id) is not None


def test_announcements_delete_teacher_success(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token
    ann_id = _create_announcement(app, title="Delete me", created_by=teacher_id)

    response = _delete_announcement(client, ann_id, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json()["message"] == "Announcement deleted"
    assert _announcement_exists(app, ann_id) is False

def test_announcements_delete_student_forbidden(client, app, student_token, teacher_token):
    student_jwt, _ = student_token
    _, teacher_id = teacher_token
    ann_id = _create_announcement(app, title="Student cannot delete", created_by=teacher_id)

    response = _delete_announcement(client, ann_id, token=student_jwt)

    assert response.status_code == 403
    assert response.get_json()["message"] == "Only teachers can delete announcements"
    assert _announcement_exists(app, ann_id) is True


def test_announcements_delete_parent_forbidden(client, app, parent_token, teacher_token):
    parent_jwt, _ = parent_token
    _, teacher_id = teacher_token
    ann_id = _create_announcement(app, title="Parent cannot delete", created_by=teacher_id)

    response = _delete_announcement(client, ann_id, token=parent_jwt)

    assert response.status_code == 403
    assert response.get_json()["message"] == "Only teachers can delete announcements"
    assert _announcement_exists(app, ann_id) is True


def test_announcements_delete_is_idempotent_in_effect_second_call_404(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token
    ann_id = _create_announcement(app, title="Delete twice", created_by=teacher_id)

    first = _delete_announcement(client, ann_id, token=teacher_jwt)
    second = _delete_announcement(client, ann_id, token=teacher_jwt)

    assert first.status_code == 200
    assert second.status_code == 404
    assert "Announcement not found" in second.get_json()["message"]