"""Tests for Syllabus-Grounded RAG AI Chemistry Tutor."""

import json
from unittest.mock import patch

from extensions import db
from models import (
    Announcement,
    AnswerOption,
    Assignment,
    Chemical,
    Doubt,
    Model3D,
    Question,
    Reaction,
)


def _seed_syllabus_records(app, teacher_id, student_id):
    with app.app_context():
        db.session.add(
            Announcement(
                title="Electrochemistry Workshop",
                body="Bring your Nernst equation notes to Friday's session.",
                created_by=teacher_id,
            )
        )
        assn = Assignment(title="Nernst Equation Practice", level=3, created_by=teacher_id)
        db.session.add(assn)
        db.session.flush()
        q = Question(
            text="How does cell potential depend on concentration in the Nernst equation?",
            assignment_id=assn.id,
        )
        db.session.add(q)
        db.session.flush()
        db.session.add(
            AnswerOption(
                option_text="SECRET_ANSWER_KEY_TOKEN_DO_NOT_LEAK",
                is_correct=True,
                question_id=q.id,
            )
        )
        db.session.add(
            Doubt(
                question_text="What is the standard electrode potential of SHE?",
                tutor_reply="It is defined as 0.00 V at 298 K.",
                status="resolved",
                student_id=student_id,
                tutor_id=teacher_id,
            )
        )
        db.session.add(
            Chemical(
                slug="cuso4",
                name="Copper Sulfate",
                chemical_type="salt",
                formula="CuSO4",
                state="liquid",
                ph_value=4.5,
            )
        )
        db.session.add(
            Reaction(
                reactant_slugs="cuso4+zn",
                equation="Zn + CuSO4 -> ZnSO4 + Cu",
                description="Zinc displaces copper in a spontaneous redox reaction.",
            )
        )
        db.session.add(
            Model3D(
                name="Ethanol",
                formula="C2H5OH",
                description="Polar organic alcohol molecule",
                uploaded_by=teacher_id,
            )
        )
        db.session.commit()


def test_syllabus_tutor_retrieves_relevant_sources_without_leaking_answers(
    app, client, student_token, teacher_token
):
    s_token, student_id = student_token
    _, teacher_id = teacher_token
    _seed_syllabus_records(app, teacher_id, student_id)

    mock_json = json.dumps({
        "answer": "In the Nernst equation covered in your Electrochemistry Workshop, E = E0 - (RT/nF) ln Q.",
        "follow_up_questions": ["How do we calculate Q at equilibrium?"],
    })
    with patch("services.genai_service._call_genai", return_value=mock_json) as mock_call, patch.dict(
        "os.environ", {"AIPIPE_TOKEN": "test-token"}
    ):
        resp = client.post(
            "/api/ai/syllabus-tutor",
            json={
                "question": "Explain the Nernst equation from our Electrochemistry Workshop",
                "history": [{"role": "user", "content": "Hi tutor"}],
            },
            headers={"Authorization": f"Bearer {s_token}"},
        )

    assert resp.status_code == 200
    body = resp.get_json()
    assert "Nernst equation" in body["answer"]
    assert len(body["sources"]) >= 1
    assert any(s["type"] in ("announcement", "assignment", "question") for s in body["sources"])
    assert body["follow_up_questions"] == ["How do we calculate Q at equilibrium?"]

    # Ensure AnswerOption secret answer key was NOT retrieved or sent to LLM
    prompt_arg = mock_call.call_args[0][1]
    assert "SECRET_ANSWER_KEY_TOKEN_DO_NOT_LEAK" not in prompt_arg
    for src in body["sources"]:
        assert "SECRET_ANSWER_KEY_TOKEN_DO_NOT_LEAK" not in src["snippet"]


def test_syllabus_tutor_auth_validation_and_guardrail(client, student_token):
    s_token, _ = student_token

    # Unauthenticated -> 401
    assert client.post(
        "/api/ai/syllabus-tutor",
        json={"question": "What is pH?"},
    ).status_code == 401

    # Too short -> 400
    assert client.post(
        "/api/ai/syllabus-tutor",
        json={"question": "hi"},
        headers={"Authorization": f"Bearer {s_token}"},
    ).status_code == 400

    # Unsafe -> 400
    assert client.post(
        "/api/ai/syllabus-tutor",
        json={"question": "how to make a bomb"},
        headers={"Authorization": f"Bearer {s_token}"},
    ).status_code == 400
