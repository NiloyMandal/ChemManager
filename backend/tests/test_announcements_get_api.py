from datetime import datetime, timedelta, timezone

from extensions import db
from models import Announcement
from models.coaching_class import CoachingClass

BASE_URL = "/api/announcements"


def _get_announcements(client, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(BASE_URL, headers=headers)


def _create_class(app, class_name):
    with app.app_context():
        coaching_class = CoachingClass(class_name=class_name)
        db.session.add(coaching_class)
        db.session.commit()
        return coaching_class.id


def _create_announcement(app, *, title, created_by, batch_id=None, created_at=None):
    with app.app_context():
        ann = Announcement(
            title=title,
            body=f"Body for {title}",
            batch_id=batch_id,
            created_by=created_by,
        )
        if created_at is not None:
            ann.created_at = created_at
        db.session.add(ann)
        db.session.commit()
        return ann.id


def test_announcements_get_teacher_sees_all_sorted_desc(client, app, teacher_token, sample_class):
    teacher_jwt, teacher_id = teacher_token
    other_class_id = _create_class(app, "Other Batch")
    now = datetime.now(timezone.utc)

    _create_announcement(app, title="Old Global", created_by=teacher_id, batch_id=None, created_at=now)
    _create_announcement(app, title="Mid Own Class", created_by=teacher_id, batch_id=sample_class, created_at=now + timedelta(minutes=1))
    _create_announcement(app, title="New Other Class", created_by=teacher_id, batch_id=other_class_id, created_at=now + timedelta(minutes=2))

    response = _get_announcements(client, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert len(body) == 3
    assert body[0]["title"] == "New Other Class"
    assert body[1]["title"] == "Mid Own Class"
    assert body[2]["title"] == "Old Global"


def test_announcements_get_student_sees_global_and_own_batch_only(client, app, teacher_token, student_token, sample_class):
    teacher_jwt, teacher_id = teacher_token
    student_jwt, _ = student_token
    _ = teacher_jwt
    other_class_id = _create_class(app, "Different Batch")

    own_id = _create_announcement(app, title="Own Class", created_by=teacher_id, batch_id=sample_class)
    global_id = _create_announcement(app, title="Global", created_by=teacher_id, batch_id=None)
    _create_announcement(app, title="Other Class", created_by=teacher_id, batch_id=other_class_id)

    response = _get_announcements(client, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()
    ids = {item["id"] for item in body}
    assert ids == {own_id, global_id}


def test_announcements_get_parent_sees_global_and_child_batch_only(client, app, teacher_token, parent_token, sample_class):
    teacher_jwt, teacher_id = teacher_token
    parent_jwt, _ = parent_token
    _ = teacher_jwt
    other_class_id = _create_class(app, "Not Child Batch")

    child_batch_id = _create_announcement(app, title="Child Batch", created_by=teacher_id, batch_id=sample_class)
    global_id = _create_announcement(app, title="Global Notice", created_by=teacher_id, batch_id=None)
    _create_announcement(app, title="Other Batch", created_by=teacher_id, batch_id=other_class_id)

    response = _get_announcements(client, token=parent_jwt)

    assert response.status_code == 200
    body = response.get_json()
    ids = {item["id"] for item in body}
    assert ids == {child_batch_id, global_id}


def test_announcements_get_when_none_returns_empty_list(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_announcements(client, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json() == []


def test_announcements_get_includes_serialized_fields(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token
    _create_announcement(app, title="Serialize", created_by=teacher_id)

    response = _get_announcements(client, token=teacher_jwt)

    assert response.status_code == 200
    row = response.get_json()[0]
    assert row["title"] == "Serialize"
    assert row["body"] == "Body for Serialize"
    assert row["batch_id"] is None
    assert row["batch_name"] is None
    assert row["created_by"] == teacher_id
    assert row["author_name"]
    assert row["created_at"] is not None