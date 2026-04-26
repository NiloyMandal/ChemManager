
from extensions import db
from models import Assignment, AssignmentAttempt
from models.coaching_class import CoachingClass

BASE_URL = "/api/assignments/level"


def _get_level(client, level, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(f"{BASE_URL}/{level}", headers=headers)


def _create_class(app, name):
    with app.app_context():
        coaching_class = CoachingClass(class_name=name)
        db.session.add(coaching_class)
        db.session.commit()
        return coaching_class.id


def _create_assignment(app, *, title, level, created_by, class_id=None):
    with app.app_context():
        assignment = Assignment(
            title=title,
            level=level,
            created_by=created_by,
            class_id=class_id,
        )
        db.session.add(assignment)
        db.session.commit()
        return assignment.id


def _create_attempt(app, *, student_id, assignment_id, score=2.0, max_score=2.0, attempt_number=1):
    with app.app_context():
        attempt = AssignmentAttempt(
            student_id=student_id,
            assignment_id=assignment_id,
            attempt_number=attempt_number,
            score=score,
            max_score=max_score,
            percentage=(score / max_score) * 100 if max_score else 0,
        )
        db.session.add(attempt)
        db.session.commit()


def test_assignments_level_teacher_gets_all_assignments_for_level(client, app, teacher_token, sample_class):
    teacher_jwt, teacher_id = teacher_token
    other_class_id = _create_class(app, "Other Level Batch")

    _create_assignment(app, title="General L3", level=3, created_by=teacher_id, class_id=None)
    _create_assignment(app, title="Own Class L3", level=3, created_by=teacher_id, class_id=sample_class)
    _create_assignment(app, title="Other Class L3", level=3, created_by=teacher_id, class_id=other_class_id)

    response = _get_level(client, 3, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert len(body) == 3


def test_assignments_level_student_sees_only_own_class_and_general(client, app, teacher_token, student_token, sample_class):
    student_jwt, _ = student_token
    _, teacher_id = teacher_token
    other_class_id = _create_class(app, "Different Batch")

    own_id = _create_assignment(app, title="Own Class", level=2, created_by=teacher_id, class_id=sample_class)
    general_id = _create_assignment(app, title="General", level=2, created_by=teacher_id, class_id=None)
    _create_assignment(app, title="Other Class", level=2, created_by=teacher_id, class_id=other_class_id)

    response = _get_level(client, 2, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()
    returned_ids = {item["id"] for item in body}
    assert returned_ids == {own_id, general_id}


def test_assignments_level_student_attempted_flag_is_annotated(client, app, teacher_token, student_token, sample_class):
    student_jwt, student_id = student_token
    _, teacher_id = teacher_token

    attempted_id = _create_assignment(app, title="Attempted", level=4, created_by=teacher_id, class_id=sample_class)
    not_attempted_id = _create_assignment(app, title="Not Attempted", level=4, created_by=teacher_id, class_id=None)
    _create_attempt(app, student_id=student_id, assignment_id=attempted_id)

    response = _get_level(client, 4, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()
    by_id = {item["id"]: item for item in body}
    assert by_id[attempted_id]["attempted"] is True
    assert by_id[not_attempted_id]["attempted"] is False


def test_assignments_level_invalid_level_returns_400(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_level(client, 0, token=teacher_jwt)

    assert response.status_code == 400
    assert "Invalid level" in response.get_json()["message"]

def test_assignments_level_no_assignments_returns_empty_list(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_level(client, 5, token=teacher_jwt)

    assert response.status_code == 200
    assert response.get_json() == []


def test_assignments_level_parent_can_view_level_assignments(client, app, parent_token, teacher_token):
    parent_jwt, _ = parent_token
    _, teacher_id = teacher_token
    _create_assignment(app, title="Parent Visible", level=1, created_by=teacher_id, class_id=None)

    response = _get_level(client, 1, token=parent_jwt)

    assert response.status_code == 200
    assert len(response.get_json()) >= 1