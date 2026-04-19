"""Focused tests for GET /api/assignments/{assignment_id}."""

from extensions import db
from models import AnswerOption, Assignment, AssignmentAttempt, Question
from models.coaching_class import CoachingClass

BASE_URL = "/api/assignments"


def _get_assignment(client, assignment_id, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(f"{BASE_URL}/{assignment_id}", headers=headers)


def _create_class(app, class_name):
    with app.app_context():
        coaching_class = CoachingClass(class_name=class_name)
        db.session.add(coaching_class)
        db.session.commit()
        return coaching_class.id


def _create_assignment_with_question(app, *, teacher_id, class_id=None):
    with app.app_context():
        assignment = Assignment(
            title="Get Assignment Target",
            level=3,
            created_by=teacher_id,
            class_id=class_id,
            allow_multiple_attempts=True,
        )
        db.session.add(assignment)
        db.session.flush()

        question = Question(
            text="What is H2SO4?",
            marks=2.0,
            negative_marks=0.5,
            assignment_id=assignment.id,
        )
        db.session.add(question)
        db.session.flush()

        correct_option = AnswerOption(
            option_text="Sulfuric acid",
            is_correct=True,
            question_id=question.id,
        )
        wrong_option = AnswerOption(
            option_text="Hydrochloric acid",
            is_correct=False,
            question_id=question.id,
        )
        db.session.add(correct_option)
        db.session.add(wrong_option)
        db.session.commit()
        return assignment.id


def _create_attempt(app, *, student_id, assignment_id, score=1.5, max_score=2.0, percentage=75.0):
    with app.app_context():
        attempt = AssignmentAttempt(
            student_id=student_id,
            assignment_id=assignment_id,
            attempt_number=1,
            score=score,
            max_score=max_score,
            percentage=percentage,
        )
        db.session.add(attempt)
        db.session.commit()


def test_assignments_get_assignment_teacher_success_with_questions(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token
    assignment_id = _create_assignment_with_question(app, teacher_id=teacher_id)

    response = _get_assignment(client, assignment_id, token=teacher_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["id"] == assignment_id
    assert body["title"] == "Get Assignment Target"
    assert len(body["questions"]) == 1
    assert len(body["questions"][0]["options"]) == 2


def test_assignments_get_assignment_student_same_class_success_with_attempt_fields(client, app, teacher_token, student_token, sample_class):
    student_jwt, student_id = student_token
    _, teacher_id = teacher_token
    assignment_id = _create_assignment_with_question(app, teacher_id=teacher_id, class_id=sample_class)
    _create_attempt(app, student_id=student_id, assignment_id=assignment_id)

    response = _get_assignment(client, assignment_id, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["id"] == assignment_id
    assert body["has_attempted"] is True
    assert body["previous_score"] == 1.5
    assert body["previous_max_score"] == 2.0
    assert body["previous_percentage"] == 75.0


def test_assignments_get_assignment_student_other_class_forbidden(client, app, teacher_token, student_token):
    student_jwt, _ = student_token
    _, teacher_id = teacher_token
    other_class_id = _create_class(app, "Other Access Batch")
    assignment_id = _create_assignment_with_question(app, teacher_id=teacher_id, class_id=other_class_id)

    response = _get_assignment(client, assignment_id, token=student_jwt)

    assert response.status_code == 403
    assert response.get_json()["message"] == "Assignment not accessible"


def test_assignments_get_assignment_student_without_attempt_shows_has_attempted_false(client, app, teacher_token, student_token, sample_class):
    student_jwt, _ = student_token
    _, teacher_id = teacher_token
    assignment_id = _create_assignment_with_question(app, teacher_id=teacher_id, class_id=sample_class)

    response = _get_assignment(client, assignment_id, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["has_attempted"] is False
    assert "previous_score" not in body


def test_assignments_get_assignment_not_found_returns_404(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_assignment(client, 999999, token=teacher_jwt)

    assert response.status_code == 404
    assert "Assignment not found" in response.get_json()["message"]


def test_assignments_get_assignment_parent_success(client, app, parent_token, teacher_token):
    parent_jwt, _ = parent_token
    _, teacher_id = teacher_token
    assignment_id = _create_assignment_with_question(app, teacher_id=teacher_id)

    response = _get_assignment(client, assignment_id, token=parent_jwt)

    assert response.status_code == 200
    assert response.get_json()["id"] == assignment_id