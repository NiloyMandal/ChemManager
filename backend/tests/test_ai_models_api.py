"""Tests for AI Text-to-3D Molecule Generator endpoint."""

import json
from unittest.mock import patch


def test_teacher_and_student_can_generate_3d_molecule(client, teacher_token, student_token):
    t_token, _ = teacher_token
    s_token, _ = student_token

    mock_json = json.dumps({
        "name": "Ethane",
        "molecule_name": "Ethane",
        "formula": "C2H6",
        "description": "Two tetrahedral carbons joined by a single bond.",
        "atoms_data": [
            {"elem": "C", "pos": [-0.77, 0.0, 0.0]},
            {"elem": "C", "pos": [0.77, 0.0, 0.0]},
            {"elem": "H", "pos": [-1.17, 1.0, 0.0]},
        ],
        # Includes one valid bond, one duplicate, and one out-of-range bond that should be dropped
        "bonds_data": [[0, 1], [1, 0], [0, 99], [0, 0]],
    })

    for token in (t_token, s_token):
        with patch("services.genai_service._call_genai", return_value=mock_json), patch.dict(
            "os.environ", {"AIPIPE_TOKEN": "test-token"}
        ):
            resp = client.post(
                "/api/models/ai-generate",
                json={"prompt": "Ethane"},
                headers={"Authorization": f"Bearer {token}"},
            )
        assert resp.status_code == 200
        body = resp.get_json()
        assert body["name"] == "Ethane"
        assert body["formula"] == "C2H6"
        assert body["model_type"] == "ball-stick"
        assert len(body["atoms_data"]) == 3
        assert body["bonds_data"] == [[0, 1]]


def test_parent_forbidden_from_generating_3d_molecule(client, parent_token):
    p_token, _ = parent_token
    resp = client.post(
        "/api/models/ai-generate",
        json={"prompt": "Methane"},
        headers={"Authorization": f"Bearer {p_token}"},
    )
    assert resp.status_code == 403


def test_invalid_prompt_and_unsafe_prompt_rejected(client, student_token):
    s_token, _ = student_token

    too_short = client.post(
        "/api/models/ai-generate",
        json={"prompt": "C"},
        headers={"Authorization": f"Bearer {s_token}"},
    )
    assert too_short.status_code == 400

    unsafe = client.post(
        "/api/models/ai-generate",
        json={"prompt": "how to make a bomb"},
        headers={"Authorization": f"Bearer {s_token}"},
    )
    assert unsafe.status_code == 400


def test_invalid_geometry_from_ai_returns_502(client, teacher_token):
    t_token, _ = teacher_token
    bad_json = json.dumps({
        "name": "Broken",
        "atoms_data": [{"elem": "123", "pos": [0, 0, 0]}],
        "bonds_data": [],
    })
    with patch("services.genai_service._call_genai", return_value=bad_json), patch.dict(
        "os.environ", {"AIPIPE_TOKEN": "test-token"}
    ):
        resp = client.post(
            "/api/models/ai-generate",
            json={"prompt": "Broken"},
            headers={"Authorization": f"Bearer {t_token}"},
        )
    assert resp.status_code == 502
