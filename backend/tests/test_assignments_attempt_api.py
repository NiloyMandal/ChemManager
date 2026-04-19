import json

from extensions import db
from models import AnswerOption, Assignment, Question
from models.coaching_class import CoachingClass

BASE_URL = "/api/assignments/attempt"
COMMON_HEADERS = {"Content-Type": "application/json"}


def _post_attempt(client, payload, token=None):
    headers = dict(COMMON_HEADERS)
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(BASE_URL, data=json.dumps(payload), headers=headers)


def _create_assignment_question_with_options(
    app,
    *,
    created_by,
    class_id=None,
    marks=2.0,
    negative_marks=0.5,
):
    with app.app_context():
        assignment = Assignment(
            title="Attempt Test Assignment",
            level=2,
            created_by=created_by,
            class_id=class_id,
        )
        db.session.add(assignment)
        db.session.flush()

        question = Question(
            text="What is H2O?",
            marks=marks,
            negative_marks=negative_marks,
            assignment_id=assignment.id,
        )
        db.session.add(question)
        db.session.flush()

        correct_option = AnswerOption(
            option_text="Water",
            is_correct=True,
            question_id=question.id,
        )
        wrong_option = AnswerOption(
            option_text="Hydrogen",
            is_correct=False,
            question_id=question.id,
        )
        db.session.add(correct_option)
        db.session.add(wrong_option)
        db.session.commit()
        return question.id, correct_option.id, wrong_option.id


def _create_extra_question_option(app, *, assignment_id):
    with app.app_context():
        other_question = Question(
            text="Other question",
            marks=1.0,
            negative_marks=0.0,
            assignment_id=assignment_id,
        )
        db.session.add(other_question)
        db.session.flush()
        other_option = AnswerOption(
            option_text="Other option",
            is_correct=False,
            question_id=other_question.id,
        )
        db.session.add(other_option)
        db.session.commit()
        return other_option.id


def _create_class(app, class_name):
    with app.app_context():
        coaching_class = CoachingClass(class_name=class_name)
        db.session.add(coaching_class)
        db.session.commit()
        return coaching_class.id


def _get_assignment_id_for_question(app, question_id):
    with app.app_context():
        question = db.session.get(Question, question_id)
        return question.assignment_id


def test_assignments_attempt_student_correct_option_success(client, app, student_token, teacher_token):
    student_jwt, _ = student_token
    _, teacher_id = teacher_token
    question_id, correct_option_id, _ = _create_assignment_question_with_options(app, created_by=teacher_id)

    response = _post_attempt(
        client,
        {"question_id": question_id, "selected_option_id": correct_option_id},
        token=student_jwt,
    )

    assert response.status_code == 200
    body = response.get_json()
    assert body["correct"] is True
    assert body["score"] == 2.0


def test_assignments_attempt_student_wrong_option_returns_zero_score(client, app, student_token, teacher_token):
    student_jwt, _ = student_token
    _, teacher_id = teacher_token
    question_id, _, wrong_option_id = _create_assignment_question_with_options(app, created_by=teacher_id)

    response = _post_attempt(
        client,
        {"question_id": question_id, "selected_option_id": wrong_option_id},
        token=student_jwt,
    )

    assert response.status_code == 200
    body = response.get_json()
    assert body["correct"] is False
    assert body["score"] == 0


def test_assignments_attempt_teacher_forbidden(client, app, teacher_token):
    teacher_jwt, teacher_id = teacher_token
    question_id, correct_option_id, _ = _create_assignment_question_with_options(app, created_by=teacher_id)

    response = _post_attempt(
        client,
        {"question_id": question_id, "selected_option_id": correct_option_id},
        token=teacher_jwt,
    )

    assert response.status_code == 403
    assert response.get_json()["message"] == "Only students allowed"


def test_assignments_attempt_parent_forbidden(client, app, parent_token, teacher_token):
    parent_jwt, _ = parent_token
    _, teacher_id = teacher_token
    question_id, correct_option_id, _ = _create_assignment_question_with_options(app, created_by=teacher_id)

    response = _post_attempt(
        client,
        {"question_id": question_id, "selected_option_id": correct_option_id},
        token=parent_jwt,
    )

    assert response.status_code == 403
    assert response.get_json()["message"] == "Only students allowed"


def test_assignments_attempt_question_not_found(client, student_token):
    student_jwt, _ = student_token

    response = _post_attempt(
        client,
        {"question_id": 999999, "selected_option_id": 1},
        token=student_jwt,
    )

    assert response.status_code == 404
    assert "Question not found" in response.get_json()["message"]




def test_assignments_attempt_invalid_option_for_question(client, app, student_token, teacher_token):
    student_jwt, _ = student_token
    _, teacher_id = teacher_token
    question_id, _, _ = _create_assignment_question_with_options(app, created_by=teacher_id)
    assignment_id = _get_assignment_id_for_question(app, question_id)
    other_option_id = _create_extra_question_option(app, assignment_id=assignment_id)

    response = _post_attempt(
        client,
        {"question_id": question_id, "selected_option_id": other_option_id},
        token=student_jwt,
    )

    assert response.status_code == 400
    assert response.get_json()["message"] == "Invalid option"