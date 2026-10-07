import json
from email.message import Message
from io import BytesIO
from urllib.error import HTTPError

import pytest

import api.assignment as assignment_api
import services.genai_service as genai_service


def test_provider_auth_failure_stops_model_and_provider_fallback(monkeypatch):
    monkeypatch.setenv("GENAI_PROVIDER", "gemini")
    monkeypatch.setenv("GENAI_MODEL", "gemini-3.8-flash")
    requests = []

    def reject_request(req, timeout):
        requests.append(req)
        raise HTTPError(req.full_url, 401, "Unauthorized", Message(), BytesIO(b"invalid token"))

    monkeypatch.setattr(genai_service.request, "urlopen", reject_request)

    with pytest.raises(genai_service.GenAIAuthenticationError, match="AIPIPE_TOKEN"):
        genai_service._call_genai("invalid-token", "Generate a chemistry quiz")

    assert len(requests) == 1
    assert "/models/gemini-3.8-flash:generateContent" in requests[0].full_url


def test_default_provider_uses_aipipe_openai_compatible_api(monkeypatch):
    monkeypatch.delenv("GENAI_PROVIDER", raising=False)
    monkeypatch.delenv("OPENAI_BASE_URL", raising=False)
    monkeypatch.delenv("OPENAI_MODEL", raising=False)
    requests = []

    def return_completion(req):
        requests.append(req)
        return json.dumps({"choices": [{"message": {"content": '{"ok": true}'}}]})

    monkeypatch.setattr(genai_service, "_call_api_with_retry", return_completion)

    result = genai_service._call_genai("test-aipipe-token", "Return JSON")

    assert result == '{"ok": true}'
    assert len(requests) == 1
    assert requests[0].full_url == "https://aipipe.org/openai/v1/chat/completions"
    assert requests[0].get_header("Authorization") == "Bearer test-aipipe-token"
    assert json.loads(requests[0].data)["model"] == "gpt-5-nano"


def test_assignment_generation_reports_provider_auth_failure(client, teacher_token, monkeypatch):
    token, _ = teacher_token

    def reject_generation(_payload):
        raise genai_service.GenAIAuthenticationError("provider rejected token")

    monkeypatch.setattr(assignment_api, "generate_assignment_content", reject_generation)

    response = client.post(
        "/api/assignments/generate",
        json={
            "title": "Organic Chemistry Quiz",
            "topic": "organic chemistry",
            "difficulty": 2,
            "num_questions": 3,
        },
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 502
    assert "AIPIPE_TOKEN" in response.get_json()["message"]
