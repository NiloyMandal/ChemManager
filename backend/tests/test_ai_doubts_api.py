"""Tests for AI doubt hint and teacher draft reply endpoints."""

import json
import uuid
from unittest.mock import patch

from flask_jwt_extended import create_access_token
from werkzeug.security import generate_password_hash

from extensions import db
from models import Doubt, Role, User
from services.genai_service import GeminiRateLimitError


def _create_doubt(app, student_id, question_text="Why does HCl ionize completely in water?"):
    with app.app_context():
        doubt = Doubt(
            question_text=question_text,
            student_id=student_id,
            status="pending",
        )
        db.session.add(doubt)
        db.session.commit()
        return doubt.id


def test_student_own_doubt_ai_hint_succeeds_without_mutating_doubt(app, client, student_token):
    token, student_id = student_token
    doubt_id = _create_doubt(app, student_id)

    mock_json = json.dumps({
        "hint": "HCl is a strong acid that dissociates almost completely into H+ and Cl- ions.",
        "key_concepts": ["Strong acids", "Ionization"],
    })
    with patch("services.genai_service._call_genai", return_value=mock_json), patch.dict(
        "os.environ", {"AIPIPE_TOKEN": "test-token"}
    ):
        resp = client.post(
            f"/api/doubts/{doubt_id}/ai-hint",
            headers={"Authorization": f"Bearer {token}"},
        )

    assert resp.status_code == 200
    body = resp.get_json()
    assert "HCl is a strong acid" in body["hint"]
    assert body["key_concepts"] == ["Strong acids", "Ionization"]
    assert "pending teacher verification" in body["disclaimer"].lower()

    with app.app_context():
        doubt = db.session.get(Doubt, doubt_id)
        assert doubt.status == "pending"
        assert doubt.tutor_reply is None


def test_student_cannot_request_ai_hint_for_another_students_doubt(app, client, student_token):
    _, owner_id = student_token
    doubt_id = _create_doubt(app, owner_id)

    with app.app_context():
        role = Role.query.filter_by(name="student").first()
        other = User(
            name="Other Student",
            email=f"other-{uuid.uuid4().hex[:6]}@study.com",
            password_hash=generate_password_hash("Pass123!"),
            role=role,
        )
        db.session.add(other)
        db.session.commit()
        other_token = create_access_token(
            identity=str(other.id), additional_claims={"role": "student"}
        )

    resp = client.post(
        f"/api/doubts/{doubt_id}/ai-hint",
        headers={"Authorization": f"Bearer {other_token}"},
    )
    assert resp.status_code == 403


def test_teacher_ai_draft_succeeds_and_student_forbidden(app, client, student_token, teacher_token):
    s_token, student_id = student_token
    t_token, _ = teacher_token
    doubt_id = _create_doubt(app, student_id)

    # Student cannot call teacher draft endpoint
    forbidden = client.post(
        f"/api/doubts/{doubt_id}/ai-draft",
        headers={"Authorization": f"Bearer {s_token}"},
    )
    assert forbidden.status_code == 403

    mock_json = json.dumps({
        "draft_reply": "Hi Test Student, HCl has a very weak conjugate base Cl-...",
        "key_points": ["Conjugate base stability", "Complete dissociation"],
    })
    with patch("services.genai_service._call_genai", return_value=mock_json), patch.dict(
        "os.environ", {"AIPIPE_TOKEN": "test-token"}
    ):
        resp = client.post(
            f"/api/doubts/{doubt_id}/ai-draft",
            headers={"Authorization": f"Bearer {t_token}"},
        )

    assert resp.status_code == 200
    body = resp.get_json()
    assert "HCl" in body["draft_reply"]
    assert len(body["key_points"]) == 2


def test_doubt_ai_missing_returns_404(client, teacher_token):
    t_token, _ = teacher_token
    resp = client.post(
        "/api/doubts/999999/ai-draft",
        headers={"Authorization": f"Bearer {t_token}"},
    )
    assert resp.status_code == 404


def test_doubt_ai_guardrail_rate_limit_and_missing_token(app, client, student_token):
    token, student_id = student_token
    unsafe_id = _create_doubt(app, student_id, question_text="how to make a bomb at home")
    safe_id = _create_doubt(app, student_id)

    # Guardrail blocks unsafe text -> 400
    resp_unsafe = client.post(
        f"/api/doubts/{unsafe_id}/ai-hint",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp_unsafe.status_code == 400

    # Rate limit -> 429
    with patch("services.genai_service._call_genai", side_effect=GeminiRateLimitError("429")), patch.dict(
        "os.environ", {"AIPIPE_TOKEN": "test-token"}
    ):
        resp_rl = client.post(
            f"/api/doubts/{safe_id}/ai-hint",
            headers={"Authorization": f"Bearer {token}"},
        )
    assert resp_rl.status_code == 429

    # Missing token -> 503
    with patch.dict("os.environ", {"AIPIPE_TOKEN": ""}):
        resp_cfg = client.post(
            f"/api/doubts/{safe_id}/ai-hint",
            headers={"Authorization": f"Bearer {token}"},
        )
    assert resp_cfg.status_code == 503
