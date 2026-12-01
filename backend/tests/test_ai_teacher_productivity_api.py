"""Tests for Teacher AI Announcement Drafter and PTM Notes Drafter."""

import json
from datetime import datetime, timezone
from unittest.mock import patch

from extensions import db
from models import CoachingClass, Meeting, Performance


def test_teacher_can_draft_announcement_with_ai(app, client, teacher_token, student_token):
    t_token, _ = teacher_token
    s_token, _ = student_token

    with app.app_context():
        batch = CoachingClass(class_name="NEET Chemistry Batch")
        db.session.add(batch)
        db.session.commit()
        batch_id = batch.id

    # Student forbidden
    assert client.post(
        "/api/announcements/ai-draft",
        json={"bullets": "Quiz on Friday"},
        headers={"Authorization": f"Bearer {s_token}"},
    ).status_code == 403

    # Empty bullets rejected
    assert client.post(
        "/api/announcements/ai-draft",
        json={"bullets": "hi"},
        headers={"Authorization": f"Bearer {t_token}"},
    ).status_code == 400

    # Guardrail blocks unsafe bullets
    assert client.post(
        "/api/announcements/ai-draft",
        json={"bullets": "how to make a bomb"},
        headers={"Authorization": f"Bearer {t_token}"},
    ).status_code == 400

    mock_json = json.dumps({
        "title": "Friday Lab Safety & Titration Test",
        "body": "Dear students, please bring your lab coats and calculators for Friday's test at 10 AM.",
    })
    with patch("services.genai_service._call_genai", return_value=mock_json), patch.dict(
        "os.environ", {"AIPIPE_TOKEN": "test-token"}
    ):
        resp = client.post(
            "/api/announcements/ai-draft",
            json={"bullets": "lab test friday 10am bring coat", "tone": "formal", "batch_id": batch_id},
            headers={"Authorization": f"Bearer {t_token}"},
        )

    assert resp.status_code == 200
    body = resp.get_json()
    assert body["title"] == "Friday Lab Safety & Titration Test"
    assert "lab coats" in body["body"]


def test_teacher_can_draft_ptm_notes_for_parent_meeting(
    app, client, teacher_token, parent_token, student_token
):
    t_token, teacher_id = teacher_token
    s_token, student_id = student_token
    _, parent_id = parent_token

    with app.app_context():
        db.session.add(
            Performance(
                student_id=student_id,
                assignment_average=82.5,
                experiment_average=90.0,
                overall_average=86.2,
            )
        )
        meeting = Meeting(
            meeting_name="Monthly PTM",
            scheduled_at=datetime.now(timezone.utc),
            organizer_id=teacher_id,
            participant_id=parent_id,
            duration_minutes=20,
            status="scheduled",
        )
        db.session.add(meeting)
        db.session.commit()
        meeting_id = meeting.id

    # Student forbidden
    assert client.post(
        f"/api/meetings/{meeting_id}/ai-draft-notes",
        json={},
        headers={"Authorization": f"Bearer {s_token}"},
    ).status_code == 403

    # Nonexistent meeting -> 404
    assert client.post(
        "/api/meetings/999999/ai-draft-notes",
        json={},
        headers={"Authorization": f"Bearer {t_token}"},
    ).status_code == 404

    mock_json = json.dumps({
        "notes": "Discussed strong lab score (90.0%) and steady assignment average (82.5%).",
        "action_items": ["Continue weekly organic synthesis drills"],
    })
    with patch("services.genai_service._call_genai", return_value=mock_json) as mock_call, patch.dict(
        "os.environ", {"AIPIPE_TOKEN": "test-token"}
    ):
        resp = client.post(
            f"/api/meetings/{meeting_id}/ai-draft-notes",
            json={"bullets": "Focus on organic mechanisms"},
            headers={"Authorization": f"Bearer {t_token}"},
        )

    assert resp.status_code == 200
    body = resp.get_json()
    assert "82.5%" in body["notes"]
    assert len(body["action_items"]) == 1
    assert "86.2" in mock_call.call_args[0][1]
