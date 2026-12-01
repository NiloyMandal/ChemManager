"""Tests for Organic Canvas AI Structure Analyzer endpoint."""

import json
from unittest.mock import patch


def test_student_can_analyze_drawn_structure_with_snapped_clustering(client, student_token):
    s_token, _ = student_token

    mock_json = json.dumps({
        "iupac_name": "ethanol",
        "common_name": "ethyl alcohol",
        "molecular_formula": "C2H6O",
        "functional_groups": ["Hydroxyl (-OH)"],
        "hybridization_summary": "Two sp3 carbons and an sp3 oxygen.",
        "explanation": "A two-carbon saturated chain bonded to a hydroxyl group.",
        "confidence": "high",
    })

    # Two bonds sharing a vertex within 15px snap radius + an 'O' label at the end
    payload = {
        "bonds": [
            {"start": {"x": 100, "y": 100}, "end": {"x": 150, "y": 100}, "type": "single"},
            {"start": {"x": 152, "y": 102}, "end": {"x": 200, "y": 100}, "type": "single"},
        ],
        "atom_labels": [
            {"position": {"x": 201, "y": 99}, "label": "O"},
        ],
    }

    with patch("services.genai_service._call_genai", return_value=mock_json) as mock_call, patch.dict(
        "os.environ", {"AIPIPE_TOKEN": "test-token"}
    ):
        resp = client.post(
            "/api/ai/analyze-structure",
            json=payload,
            headers={"Authorization": f"Bearer {s_token}"},
        )

    assert resp.status_code == 200
    body = resp.get_json()
    assert body["iupac_name"] == "ethanol"
    assert body["molecular_formula"] == "C2H6O"
    assert "Hydroxyl (-OH)" in body["functional_groups"]
    # Verify clustered prompt included 3 atoms (C, C, O) instead of 5
    prompt_arg = mock_call.call_args[0][1]
    assert '"elem": "O"' in prompt_arg
    assert '"id": 2' in prompt_arg
    assert '"id": 3' not in prompt_arg


def test_structure_analyzer_rejects_empty_parent_and_unsafe_notes(
    client, student_token, parent_token
):
    s_token, _ = student_token
    p_token, _ = parent_token

    assert client.post(
        "/api/ai/analyze-structure",
        json={"bonds": [], "atom_labels": []},
        headers={"Authorization": f"Bearer {s_token}"},
    ).status_code == 400

    assert client.post(
        "/api/ai/analyze-structure",
        json={
            "bonds": [{"start": {"x": 0, "y": 0}, "end": {"x": 50, "y": 0}, "type": "single"}],
            "atom_labels": [],
        },
        headers={"Authorization": f"Bearer {p_token}"},
    ).status_code == 403

    assert client.post(
        "/api/ai/analyze-structure",
        json={
            "bonds": [{"start": {"x": 0, "y": 0}, "end": {"x": 50, "y": 0}, "type": "single"}],
            "atom_labels": [],
            "notes": "how to make a bomb",
        },
        headers={"Authorization": f"Bearer {s_token}"},
    ).status_code == 400
