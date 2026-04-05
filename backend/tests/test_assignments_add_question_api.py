"""Focused tests for POST /api/assignments/{assignment_id}/question."""

import json

import pytest
from marshmallow import ValidationError

from extensions import db
from models import Assignment, Question

BASE_URL = "/api/assignments"
COMMON_HEADERS = {"Content-Type": "application/json"}


def _post_question(client, assignment_id, payload, token=None):
    headers = dict(COMMON_HEADERS)
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(f"{BASE_URL}/{assignment_id}/question", data=json.dumps(payload), headers=headers)


def _create_assignment(app, *, teacher_id):
    with app.app_context():
        assignment = Assignment(
            title="Question Target Assignment",
            level=2,
            created_by=teacher_id,
        )
        db.session.add(assignment)
        db.session.commit()
        return assignment.id


def _latest_question_for_assignment(app, assignment_id):
    with app.app_context():
        return Question.query.filter_by(assignment_id=assignment_id).order_by(Question.id.desc()).first()


def test_assignments_add_question_teacher_success(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token
    assignment_id = _create_assignment(app, teacher_id=teacher_id)

    response = _post_question(
        client,
        assignment_id,
        {"text": "What is pH of pure water?", "marks": 2.0, "negative_marks": 0.25},
        token=teacher_jwt,
    )

    assert response.status_code == 201
    assert response.get_json()["message"] == "Question added"

    created = _latest_question_for_assignment(app, assignment_id)
    assert created is not None
    assert created.text == "What is pH of pure water?"
    assert created.marks == 2.0
    assert created.negative_marks == 0.25


def test_assignments_add_question_teacher_uses_default_marks_and_negative_marks(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token
    assignment_id = _create_assignment(app, teacher_id=teacher_id)

    response = _post_question(
        client,
        assignment_id,
        {"text": "Default scoring question"},
        token=teacher_jwt,
    )

    assert response.status_code == 201
    created = _latest_question_for_assignment(app, assignment_id)
    assert created.marks == 1.0
    assert created.negative_marks == 0.0


def test_assignments_add_question_assignment_not_found(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _post_question(
        client,
        999999,
        {"text": "Ghost assignment question", "marks": 1.0},
        token=teacher_jwt,
    )

    assert response.status_code == 404
    assert "Assignment not found" in response.get_json()["message"]


def test_assignments_add_question_student_forbidden(client, app, student_token, teacher_token):
    student_jwt, _ = student_token
    _, teacher_id = teacher_token
    assignment_id = _create_assignment(app, teacher_id=teacher_id)

    response = _post_question(
        client,
        assignment_id,
        {"text": "Student should fail", "marks": 1.0},
        token=student_jwt,
    )

    assert response.status_code == 403
    assert response.get_json()["message"] == "Only tutor allowed"


def test_assignments_add_question_parent_forbidden(client, app, parent_token, teacher_token):
    parent_jwt, _ = parent_token
    _, teacher_id = teacher_token
    assignment_id = _create_assignment(app, teacher_id=teacher_id)

    response = _post_question(
        client,
        assignment_id,
        {"text": "Parent should fail", "marks": 1.0},
        token=parent_jwt,
    )

    assert response.status_code == 403
    assert response.get_json()["message"] == "Only tutor allowed"


def test_assignments_add_question_missing_text_raises_validation_error(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token
    assignment_id = _create_assignment(app, teacher_id=teacher_id)

    with pytest.raises(ValidationError) as exc:
        _post_question(
            client,
            assignment_id,
            {"marks": 2.0, "negative_marks": 0.5},
            token=teacher_jwt,
        )

    assert "text" in exc.value.messages

