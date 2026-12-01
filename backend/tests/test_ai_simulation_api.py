"""Tests for Virtual Lab AI Reaction Tutor and Teacher Reaction Generator endpoints."""

import json
from unittest.mock import patch

from extensions import db
from models import Chemical


def test_student_and_teacher_can_explain_lab_reaction(client, student_token, teacher_token):
    s_token, _ = student_token
    t_token, _ = teacher_token

    mock_json = json.dumps({
        "summary": "Hydrochloric acid donates a proton to hydroxide ions forming water and NaCl.",
        "balanced_equation": "HCl + NaOH -> NaCl + H2O",
        "reaction_type": "Neutralization",
        "mechanism_steps": ["Proton transfer from H3O+ to OH-", "Exothermic heat release"],
        "safety_notes": ["Wear safety goggles"],
        "predicted_outcome": "Warm clear solution around pH 7",
    })

    for token in (s_token, t_token):
        with patch("services.genai_service._call_genai", return_value=mock_json), patch.dict(
            "os.environ", {"AIPIPE_TOKEN": "test-token"}
        ):
            resp = client.post(
                "/api/simulation/ai-explain",
                json={"reactants": ["Hydrochloric Acid (HCl)", "Sodium Hydroxide (NaOH)"], "ph": 7},
                headers={"Authorization": f"Bearer {token}"},
            )
        assert resp.status_code == 200
        body = resp.get_json()
        assert body["reaction_type"] == "Neutralization"
        assert len(body["mechanism_steps"]) == 2


def test_explain_lab_reaction_validation_and_role_checks(client, student_token, parent_token):
    s_token, _ = student_token
    p_token, _ = parent_token

    assert client.post(
        "/api/simulation/ai-explain",
        json={"reactants": ["HCl"]},
        headers={"Authorization": f"Bearer {p_token}"},
    ).status_code == 403

    assert client.post(
        "/api/simulation/ai-explain",
        json={"reactants": []},
        headers={"Authorization": f"Bearer {s_token}"},
    ).status_code == 400


def test_teacher_can_generate_reaction_metadata_and_clamps_values(app, client, teacher_token, student_token):
    t_token, _ = teacher_token
    s_token, _ = student_token

    with app.app_context():
        db.session.add(Chemical(slug="hcl", name="Hydrochloric Acid", chemical_type="acid", formula="HCl"))
        db.session.add(Chemical(slug="naoh", name="Sodium Hydroxide", chemical_type="base", formula="NaOH"))
        db.session.commit()

    # Student forbidden
    assert client.post(
        "/api/simulation/reactions/ai-generate",
        json={"reactant_slugs": ["hcl", "naoh"]},
        headers={"Authorization": f"Bearer {s_token}"},
    ).status_code == 403

    # Less than 2 slugs rejected
    assert client.post(
        "/api/simulation/reactions/ai-generate",
        json={"reactant_slugs": ["hcl"]},
        headers={"Authorization": f"Bearer {t_token}"},
    ).status_code == 400

    mock_json = json.dumps({
        "equation": "HCl + NaOH -> NaCl + H2O",
        "description": "Strong acid and strong base neutralize exothermically.",
        "result_color": "bg-green-100",
        "result_hex": "invalid-hex",
        "bubbles": False,
        "precipitate": "rainbow",
        "heat": 999,
        "ph_change": 20,
        "consumes_solids": False,
        "safety_warning": "",
    })
    with patch("services.genai_service._call_genai", return_value=mock_json), patch.dict(
        "os.environ", {"AIPIPE_TOKEN": "test-token"}
    ):
        resp = client.post(
            "/api/simulation/reactions/ai-generate",
            json={"reactant_slugs": ["hcl", "naoh"]},
            headers={"Authorization": f"Bearer {t_token}"},
        )

    assert resp.status_code == 200
    body = resp.get_json()
    assert body["equation"] == "HCl + NaOH -> NaCl + H2O"
    assert body["result_hex"] == "#e2e8f0"
    assert body["precipitate"] == ""
    assert body["heat"] == 150
    assert body["ph_change"] == 14.0
