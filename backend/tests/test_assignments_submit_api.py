
import json

from extensions import db
from models import AnswerOption, Assignment, AssignmentAttempt, Performance, Question

BASE_URL = "/api/assignments/submit"
COMMON_HEADERS = {"Content-Type": "application/json"}


def _post_submit(client, payload, token=None):
    headers = dict(COMMON_HEADERS)
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(BASE_URL, data=json.dumps(payload), headers=headers)


def _create_assignment_with_two_questions(app, *, teacher_id, allow_multiple_attempts=False):
    with app.app_context():
        assignment = Assignment(
            title="Submit Target",
            level=3,
            created_by=teacher_id,
            allow_multiple_attempts=allow_multiple_attempts,
        )
        db.session.add(assignment)
        db.session.flush()

        q1 = Question(
            text="Q1",
            marks=2.0,
            negative_marks=1.0,
            assignment_id=assignment.id,
        )
        q2 = Question(
            text="Q2",
            marks=3.0,
            negative_marks=0.5,
            assignment_id=assignment.id,
        )
        db.session.add(q1)
        db.session.add(q2)
        db.session.flush()

        q1_correct = AnswerOption(option_text="Q1-C", is_correct=True, question_id=q1.id)
        q1_wrong = AnswerOption(option_text="Q1-W", is_correct=False, question_id=q1.id)
        q2_correct = AnswerOption(option_text="Q2-C", is_correct=True, question_id=q2.id)
        q2_wrong = AnswerOption(option_text="Q2-W", is_correct=False, question_id=q2.id)
        db.session.add_all([q1_correct, q1_wrong, q2_correct, q2_wrong])
        db.session.commit()

        return {
            "assignment_id": assignment.id,
            "q1_id": q1.id,
            "q2_id": q2.id,
            "q1_correct": q1_correct.id,
            "q1_wrong": q1_wrong.id,
            "q2_correct": q2_correct.id,
            "q2_wrong": q2_wrong.id,
        }


def _get_attempts_for_student_assignment(app, student_id, assignment_id):
    with app.app_context():
        return AssignmentAttempt.query.filter_by(student_id=student_id, assignment_id=assignment_id).order_by(AssignmentAttempt.attempt_number.asc()).all()


def _get_performance(app, student_id):
    with app.app_context():
        return db.session.get(Performance, student_id)


def test_assignments_submit_student_success_updates_attempt_and_performance(client, app, student_token, teacher_token):
    student_jwt, student_id = student_token
    _, teacher_id = teacher_token
    ids = _create_assignment_with_two_questions(app, teacher_id=teacher_id)

    payload = {
        "assignment_id": ids["assignment_id"],
        "answers": [
            {"question_id": ids["q1_id"], "selected_option_id": ids["q1_correct"]},
            {"question_id": ids["q2_id"], "selected_option_id": ids["q2_correct"]},
        ],
    }
    response = _post_submit(client, payload, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["score"] == 5.0
    assert body["max_score"] == 5.0
    assert body["percentage"] == 100.0

    attempts = _get_attempts_for_student_assignment(app, student_id, ids["assignment_id"])
    assert len(attempts) == 1
    assert attempts[0].attempt_number == 1

    perf = _get_performance(app, student_id)
    assert perf is not None
    assert perf.total_assignment_score == 5.0
    assert perf.total_assignment_max_score == 5.0


def test_assignments_submit_score_floor_at_zero_on_negative_total(client, app, student_token, teacher_token):
    student_jwt, _ = student_token
    _, teacher_id = teacher_token
    ids = _create_assignment_with_two_questions(app, teacher_id=teacher_id)

    payload = {
        "assignment_id": ids["assignment_id"],
        "answers": [
            {"question_id": ids["q1_id"], "selected_option_id": ids["q1_wrong"]},
            {"question_id": ids["q2_id"], "selected_option_id": ids["q2_wrong"]},
        ],
    }
    response = _post_submit(client, payload, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["score"] == 0
    assert body["max_score"] == 5.0
    assert body["percentage"] == 0.0


def test_assignments_submit_assignment_not_found(client, student_token):
    student_jwt, _ = student_token

    response = _post_submit(
        client,
        {"assignment_id": 999999, "answers": []},
        token=student_jwt,
    )

    assert response.status_code == 404
    assert "Assignment not found" in response.get_json()["message"]


def test_assignments_submit_teacher_forbidden(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _post_submit(
        client,
        {"assignment_id": 1, "answers": []},
        token=teacher_jwt,
    )

    assert response.status_code == 403
    assert response.get_json()["message"] == "Only students allowed"


def test_assignments_submit_parent_forbidden(client, parent_token):
    parent_jwt, _ = parent_token

    response = _post_submit(
        client,
        {"assignment_id": 1, "answers": []},
        token=parent_jwt,
    )

    assert response.status_code == 403
    assert response.get_json()["message"] == "Only students allowed"


def test_assignments_submit_second_attempt_disallowed_when_multiple_attempts_false(client, app, student_token, teacher_token):
    student_jwt, _ = student_token
    _, teacher_id = teacher_token
    ids = _create_assignment_with_two_questions(app, teacher_id=teacher_id, allow_multiple_attempts=False)

    first_payload = {
        "assignment_id": ids["assignment_id"],
        "answers": [
            {"question_id": ids["q1_id"], "selected_option_id": ids["q1_correct"]},
        ],
    }
    first = _post_submit(client, first_payload, token=student_jwt)
    second = _post_submit(client, first_payload, token=student_jwt)

    assert first.status_code == 200
    assert second.status_code == 400
    assert second.get_json()["message"] == "You have already attempted this assignment"


def test_assignments_submit_second_attempt_allowed_updates_attempt_number(client, app, student_token, teacher_token):
    student_jwt, student_id = student_token
    _, teacher_id = teacher_token
    ids = _create_assignment_with_two_questions(app, teacher_id=teacher_id, allow_multiple_attempts=True)

    first_payload = {
        "assignment_id": ids["assignment_id"],
        "answers": [
            {"question_id": ids["q1_id"], "selected_option_id": ids["q1_correct"]},
        ],
    }
    second_payload = {
        "assignment_id": ids["assignment_id"],
        "answers": [
            {"question_id": ids["q2_id"], "selected_option_id": ids["q2_correct"]},
        ],
    }

    first = _post_submit(client, first_payload, token=student_jwt)
    second = _post_submit(client, second_payload, token=student_jwt)

    assert first.status_code == 200
    assert second.status_code == 200

    attempts = _get_attempts_for_student_assignment(app, student_id, ids["assignment_id"])
    assert len(attempts) == 2
    assert attempts[0].attempt_number == 1
    assert attempts[1].attempt_number == 2