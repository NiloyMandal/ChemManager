"""Tests for Socratic Quiz Mistake Explainer and Adaptive Practice Generator."""

import json
from unittest.mock import patch

from extensions import db
from models import AnswerOption, Assignment, AssignmentAttempt, Question


def _seed_question(app, teacher_id):
    with app.app_context():
        assignment = Assignment(title="Chemical Bonding Basics", level=2, created_by=teacher_id)
        db.session.add(assignment)
        db.session.flush()
        question = Question(
            text="Which bond involves sharing of electron pairs between atoms?",
            marks=1,
            negative_marks=0,
            assignment_id=assignment.id,
        )
        db.session.add(question)
        db.session.flush()
        opt_wrong = AnswerOption(option_text="Ionic bond", is_correct=False, question_id=question.id)
        opt_right = AnswerOption(option_text="Covalent bond", is_correct=True, question_id=question.id)
        db.session.add_all([opt_wrong, opt_right])
        db.session.commit()
        return assignment.id, question.id, opt_wrong.id, opt_right.id


def test_explain_quiz_mistake_uses_db_verified_answer(app, client, student_token, teacher_token):
    s_token, _ = student_token
    _, teacher_id = teacher_token
    _, q_id, wrong_id, _ = _seed_question(app, teacher_id)

    mock_json = json.dumps({
        "why_selected_is_wrong": "Ionic bonds transfer electrons rather than sharing them.",
        "explanation": "Nonmetals with similar electronegativity share electron pairs via covalent bonding.",
        "concept_to_review": "Covalent vs Ionic Bonding",
        "hint": "Think 'co-' = sharing valence electrons.",
    })
    with patch("services.genai_service._call_genai", return_value=mock_json) as mock_call, patch.dict(
        "os.environ", {"AIPIPE_TOKEN": "test-token"}
    ):
        resp = client.post(
            "/api/assignments/ai-explain-mistake",
            json={"question_id": q_id, "selected_option_id": wrong_id},
            headers={"Authorization": f"Bearer {s_token}"},
        )

    assert resp.status_code == 200
    body = resp.get_json()
    assert body["concept_to_review"] == "Covalent vs Ionic Bonding"
    assert "Covalent bond" in mock_call.call_args[0][1]


def test_explain_mistake_404_and_mismatched_option_400(app, client, student_token, teacher_token):
    s_token, _ = student_token
    _, teacher_id = teacher_token
    assignment_id, q1_id, _, _ = _seed_question(app, teacher_id)

    with app.app_context():
        q2 = Question(text="Second chemistry question?", assignment_id=assignment_id)
        db.session.add(q2)
        db.session.flush()
        opt2 = AnswerOption(option_text="Option X", is_correct=True, question_id=q2.id)
        db.session.add(opt2)
        db.session.commit()
        opt2_id = opt2.id

    assert client.post(
        "/api/assignments/ai-explain-mistake",
        json={"question_id": 999999, "selected_option_id": opt2_id},
        headers={"Authorization": f"Bearer {s_token}"},
    ).status_code == 404

    assert client.post(
        "/api/assignments/ai-explain-mistake",
        json={"question_id": q1_id, "selected_option_id": opt2_id},
        headers={"Authorization": f"Bearer {s_token}"},
    ).status_code == 400


def test_student_adaptive_practice_explicit_and_inferred_weak_topic(
    app, client, student_token, teacher_token
):
    s_token, student_id = student_token
    t_token, teacher_id = teacher_token
    assignment_id, _, _, _ = _seed_question(app, teacher_id)

    with app.app_context():
        db.session.add(
            AssignmentAttempt(
                student_id=student_id,
                assignment_id=assignment_id,
                attempt_number=1,
                score=1.0,
                max_score=5.0,
                percentage=20.0,
            )
        )
        db.session.commit()

    # Teacher forbidden on student practice
    assert client.post(
        "/api/assignments/ai-practice",
        json={"topic": "Organic Chemistry"},
        headers={"Authorization": f"Bearer {t_token}"},
    ).status_code == 403

    # Non-chemistry explicit topic rejected by domain guardrail
    assert client.post(
        "/api/assignments/ai-practice",
        json={"topic": "Medieval European Poetry"},
        headers={"Authorization": f"Bearer {s_token}"},
    ).status_code == 422

    sample_ai = json.dumps({
        "questions": [
            {
                "text": "What type of bond forms between two chlorine atoms?",
                "marks": 1,
                "negative_marks": 0,
                "options": [
                    {"option_text": "Covalent bond", "is_correct": True},
                    {"option_text": "Ionic bond", "is_correct": False},
                    {"option_text": "Metallic bond", "is_correct": False},
                    {"option_text": "Hydrogen bond", "is_correct": False},
                ],
            },
            {
                "text": "Which compound contains an ionic bond between Na+ and Cl-?",
                "marks": 1,
                "negative_marks": 0,
                "options": [
                    {"option_text": "NaCl", "is_correct": True},
                    {"option_text": "CH4", "is_correct": False},
                    {"option_text": "CO2", "is_correct": False},
                    {"option_text": "H2O", "is_correct": False},
                ],
            },
        ]
    })

    # Auto-inferred weak topic when topic is blank
    with patch("services.genai_service._call_genai", return_value=sample_ai), patch.dict(
        "os.environ", {"AIPIPE_TOKEN": "test-token"}
    ):
        resp_auto = client.post(
            "/api/assignments/ai-practice",
            json={"difficulty": 2, "num_questions": 2},
            headers={"Authorization": f"Bearer {s_token}"},
        )
    assert resp_auto.status_code == 200
    body_auto = resp_auto.get_json()
    assert body_auto["inferred_from_weak_area"] is True
    assert "Chemical Bonding Basics" in body_auto["topic"]
    assert len(body_auto["questions"]) == 2

    # Explicit chemistry topic
    with patch("services.genai_service._call_genai", return_value=sample_ai), patch.dict(
        "os.environ", {"AIPIPE_TOKEN": "test-token"}
    ):
        resp_explicit = client.post(
            "/api/assignments/ai-practice",
            json={"topic": "Chemical Bonding", "difficulty": 3, "num_questions": 2},
            headers={"Authorization": f"Bearer {s_token}"},
        )
    assert resp_explicit.status_code == 200
    assert resp_explicit.get_json()["inferred_from_weak_area"] is False
