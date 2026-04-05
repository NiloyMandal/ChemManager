"""Focused tests for POST /api/assignments/question/{question_id}/option."""

import json

import pytest
from marshmallow import ValidationError

from extensions import db
from models import AnswerOption, Assignment, Question

BASE_URL = "/api/assignments/question"
COMMON_HEADERS = {"Content-Type": "application/json"}


def _post_option(client, question_id, payload, token=None):
    headers = dict(COMMON_HEADERS)
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(f"{BASE_URL}/{question_id}/option", data=json.dumps(payload), headers=headers)


def _create_question(app, *, teacher_id):
    with app.app_context():
        assignment = Assignment(
            title="Option Target Assignment",
            level=2,
            created_by=teacher_id,
        )
        db.session.add(assignment)
        db.session.flush()

        question = Question(
            text="What is NaCl?",
            marks=1.0,
            negative_marks=0.0,
            assignment_id=assignment.id,
        )
        db.session.add(question)
        db.session.commit()
        return question.id


def _count_options_for_question(app, question_id):
    with app.app_context():
        return AnswerOption.query.filter_by(question_id=question_id).count()


def test_assignments_question_option_teacher_success(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token
    question_id = _create_question(app, teacher_id=teacher_id)

    response = _post_option(
        client,
        question_id,
        {"option_text": "Salt", "is_correct": True},
        token=teacher_jwt,
    )

    assert response.status_code == 201
    assert response.get_json()["message"] == "Option added"
    assert _count_options_for_question(app, question_id) == 1


def test_assignments_question_option_teacher_question_not_found(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _post_option(
        client,
        999999,
        {"option_text": "Any", "is_correct": False},
        token=teacher_jwt,
    )

    assert response.status_code == 404
    assert "Question not found" in response.get_json()["message"]


def test_assignments_question_option_student_forbidden(client, app, student_token, teacher_token):
    student_jwt, _ = student_token
    _, teacher_id = teacher_token
    question_id = _create_question(app, teacher_id=teacher_id)

    response = _post_option(
        client,
        question_id,
        {"option_text": "Blocked", "is_correct": False},
        token=student_jwt,
    )

    assert response.status_code == 403
    assert response.get_json()["message"] == "Only tutor allowed"


def test_assignments_question_option_parent_forbidden(client, app, parent_token, teacher_token):
    parent_jwt, _ = parent_token
    _, teacher_id = teacher_token
    question_id = _create_question(app, teacher_id=teacher_id)

    response = _post_option(
        client,
        question_id,
        {"option_text": "Blocked", "is_correct": False},
        token=parent_jwt,
    )

    assert response.status_code == 403
    assert response.get_json()["message"] == "Only tutor allowed"


def test_assignments_question_option_missing_option_text_raises_validation_error(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token
    question_id = _create_question(app, teacher_id=teacher_id)

    with pytest.raises(ValidationError) as exc:
        _post_option(
            client,
            question_id,
            {"is_correct": True},
            token=teacher_jwt,
        )

    assert "option_text" in exc.value.messages


def test_assignments_question_option_invalid_is_correct_type_raises_validation_error(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token
    question_id = _create_question(app, teacher_id=teacher_id)

    with pytest.raises(ValidationError) as exc:
        _post_option(
            client,
            question_id,
            {"option_text": "Type Error", "is_correct": []},
            token=teacher_jwt,
        )

    assert "is_correct" in exc.value.messages