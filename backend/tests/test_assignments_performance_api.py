"""Tests for GET /api/assignments/performance."""

from extensions import db
from models import Assignment, AssignmentAttempt

BASE_URL = "/api/assignments/performance"


def _get_performance(client, token):
    return client.get(BASE_URL, headers={"Authorization": f"Bearer {token}"})


def _create_assignment(app, *, title, level, created_by):
    with app.app_context():
        assignment = Assignment(title=title, level=level, created_by=created_by)
        db.session.add(assignment)
        db.session.commit()
        return assignment.id


def _create_attempt(app, *, student_id, assignment_id, score, max_score, attempt_number):
    with app.app_context():
        attempt = AssignmentAttempt(
            student_id=student_id,
            assignment_id=assignment_id,
            score=score,
            max_score=max_score,
            attempt_number=attempt_number,
            percentage=(score / max_score) * 100 if max_score else 0,
        )
        db.session.add(attempt)
        db.session.commit()


def test_assignments_performance_student_no_attempts_returns_zero_summary(client, student_token):
    student_jwt, _ = student_token

    response = _get_performance(client, token=student_jwt)

    assert response.status_code == 200
    assert response.get_json() == {"total_score": 0, "total_attempts": 0}


def test_assignments_performance_student_aggregates_scores_across_assignments(client, app, student_token, teacher_token):
    student_jwt, student_id = student_token
    _, teacher_id = teacher_token

    assignment_1 = _create_assignment(app, title="Perf A", level=1, created_by=teacher_id)
    assignment_2 = _create_assignment(app, title="Perf B", level=1, created_by=teacher_id)
    _create_attempt(app, student_id=student_id, assignment_id=assignment_1, score=7.5, max_score=10.0, attempt_number=1)
    _create_attempt(app, student_id=student_id, assignment_id=assignment_2, score=8.0, max_score=10.0, attempt_number=1)

    response = _get_performance(client, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["total_score"] == 15.5
    assert body["total_attempts"] == 2


def test_assignments_performance_ignores_other_students_attempts(client, app, student_token, teacher_token):
    student_jwt, student_id = student_token
    _, teacher_id = teacher_token

    assignment_id = _create_assignment(app, title="Perf Isolation", level=2, created_by=teacher_id)
    _create_attempt(app, student_id=student_id, assignment_id=assignment_id, score=5.0, max_score=10.0, attempt_number=1)
    _create_attempt(app, student_id=teacher_id, assignment_id=assignment_id, score=50.0, max_score=50.0, attempt_number=1)

    response = _get_performance(client, token=student_jwt)

    assert response.status_code == 200
    assert response.get_json() == {"total_score": 5.0, "total_attempts": 1}


def test_assignments_performance_counts_multiple_attempts_of_same_assignment(client, app, student_token, teacher_token):
    student_jwt, student_id = student_token
    _, teacher_id = teacher_token

    assignment_id = _create_assignment(app, title="Retry Assignment", level=3, created_by=teacher_id)
    _create_attempt(app, student_id=student_id, assignment_id=assignment_id, score=2.0, max_score=5.0, attempt_number=1)
    _create_attempt(app, student_id=student_id, assignment_id=assignment_id, score=4.0, max_score=5.0, attempt_number=2)

    response = _get_performance(client, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["total_score"] == 6.0
    assert body["total_attempts"] == 2


def test_assignments_performance_all_zero_scores_keeps_total_score_zero(client, app, student_token, teacher_token):
    student_jwt, student_id = student_token
    _, teacher_id = teacher_token

    assignment_1 = _create_assignment(app, title="Zero 1", level=2, created_by=teacher_id)
    assignment_2 = _create_assignment(app, title="Zero 2", level=4, created_by=teacher_id)
    _create_attempt(app, student_id=student_id, assignment_id=assignment_1, score=0.0, max_score=10.0, attempt_number=1)
    _create_attempt(app, student_id=student_id, assignment_id=assignment_2, score=0.0, max_score=8.0, attempt_number=1)

    response = _get_performance(client, token=student_jwt)

    assert response.status_code == 200
    assert response.get_json() == {"total_score": 0.0, "total_attempts": 2}


def test_assignments_performance_teacher_forbidden(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_performance(client, token=teacher_jwt)

    assert response.status_code == 403
    assert response.get_json()["message"] == "Only students allowed"


def test_assignments_performance_parent_forbidden(client, parent_token):
    parent_jwt, _ = parent_token

    response = _get_performance(client, token=parent_jwt)

    assert response.status_code == 403
    assert response.get_json()["message"] == "Only students allowed"