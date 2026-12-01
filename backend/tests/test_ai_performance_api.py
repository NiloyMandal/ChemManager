"""Tests for AI natural-language performance insights and parent summaries."""

import json
import uuid
from unittest.mock import patch

from flask_jwt_extended import create_access_token
from werkzeug.security import generate_password_hash

from extensions import db
from models import Assignment, AssignmentAttempt, Performance, Role, User


def test_student_can_generate_performance_insights(app, client, student_token, teacher_token):
    s_token, student_id = student_token
    _, teacher_id = teacher_token

    with app.app_context():
        assignment = Assignment(title="Thermodynamics Quiz", level=2, created_by=teacher_id)
        db.session.add(assignment)
        db.session.flush()
        db.session.add(
            AssignmentAttempt(
                student_id=student_id,
                assignment_id=assignment.id,
                attempt_number=1,
                score=7.0,
                max_score=10.0,
                percentage=70.0,
            )
        )
        db.session.add(
            Performance(
                student_id=student_id,
                assignment_average=70.0,
                experiment_average=85.0,
                overall_average=77.5,
            )
        )
        db.session.commit()

    mock_json = json.dumps({
        "summary": "Strong lab work with steady quiz scores.",
        "strengths": ["Virtual lab precision"],
        "focus_areas": ["Thermodynamics equations"],
        "action_items": ["Review enthalpy problems for 20 minutes"],
        "suggested_weak_topics": ["Thermodynamics"],
    })

    with patch("services.genai_service._call_genai", return_value=mock_json), patch.dict(
        "os.environ", {"AIPIPE_TOKEN": "test-token"}
    ):
        resp = client.post(
            "/api/performance/ai-insights",
            json={},
            headers={"Authorization": f"Bearer {s_token}"},
        )

    assert resp.status_code == 200
    body = resp.get_json()
    assert body["student_id"] == student_id
    assert body["summary"] == "Strong lab work with steady quiz scores."
    assert body["suggested_weak_topics"] == ["Thermodynamics"]


def test_parent_can_get_linked_child_insights_and_blocked_for_unlinked_child(
    app, client, parent_token, student_token
):
    p_token, _ = parent_token
    _, linked_student_id = student_token

    with app.app_context():
        student_role = Role.query.filter_by(name="student").first()
        other_student = User(
            name="Unlinked Student",
            email=f"unlinked-{uuid.uuid4().hex[:6]}@study.com",
            password_hash=generate_password_hash("Pass123!"),
            role=student_role,
        )
        db.session.add(other_student)
        db.session.commit()
        other_id = other_student.id

    mock_json = json.dumps({
        "summary": "Your child is making consistent progress.",
        "strengths": ["Attendance"],
        "focus_areas": ["Quiz consistency"],
        "action_items": ["Practice 3 numericals daily"],
        "suggested_weak_topics": ["Stoichiometry"],
    })
    with patch("services.genai_service._call_genai", return_value=mock_json), patch.dict(
        "os.environ", {"AIPIPE_TOKEN": "test-token"}
    ):
        ok = client.post(
            "/api/performance/ai-insights",
            json={"student_id": linked_student_id},
            headers={"Authorization": f"Bearer {p_token}"},
        )
    assert ok.status_code == 200
    assert ok.get_json()["student_id"] == linked_student_id

    forbidden = client.post(
        "/api/performance/ai-insights",
        json={"student_id": other_id},
        headers={"Authorization": f"Bearer {p_token}"},
    )
    assert forbidden.status_code == 403


def test_teacher_cannot_call_student_parent_insights(client, teacher_token):
    t_token, _ = teacher_token
    resp = client.post(
        "/api/performance/ai-insights",
        json={},
        headers={"Authorization": f"Bearer {t_token}"},
    )
    assert resp.status_code == 403
