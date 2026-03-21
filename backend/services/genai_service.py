import json
import os
import re
from typing import Any, Dict
from urllib import error, request


def _extract_json_block(text: str) -> Dict[str, Any]:
    """Extract a JSON object from plain text or markdown code fences."""
    text = text.strip()

    # Direct JSON object
    if text.startswith("{") and text.endswith("}"):
        return json.loads(text)

    # JSON fenced block
    fenced = re.search(r"```(?:json)?\s*(\{.*\})\s*```", text, flags=re.DOTALL)
    if fenced:
        return json.loads(fenced.group(1))

    # Best-effort first JSON object
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1 and end > start:
        return json.loads(text[start : end + 1])

    raise ValueError("Could not parse JSON from GenAI response")


def generate_weekly_plan(payload: Dict[str, Any]) -> Dict[str, Any]:
    """
    Call the configured GenAI provider and return a structured weekly plan.

    Required env vars:
    - GENAI_API_URL
    - GENAI_API_KEY

    Optional env vars:
    - GENAI_PROVIDER (default: generic_http)
    - GENAI_MODEL
    """
    provider = os.getenv("GENAI_PROVIDER", "generic_http")
    api_url = os.getenv("GENAI_API_URL")
    api_key = os.getenv("GENAI_API_KEY")
    model = os.getenv("GENAI_MODEL")

    if not api_url:
        raise RuntimeError("GENAI_API_URL is not configured")
    if not api_key:
        raise RuntimeError("GENAI_API_KEY is not configured")

    if provider != "generic_http":
        raise RuntimeError(f"Unsupported GENAI_PROVIDER: {provider}")

    prompt = (
        "You are an academic planning assistant. Generate a realistic weekly "
        "study plan as STRICT JSON only. Return this exact shape:\n"
        "{\n"
        '  "weekly_plan": {\n'
        '    "Monday": ["task", "task"],\n'
        '    "Tuesday": ["task", "task"],\n'
        '    "Wednesday": ["task", "task"],\n'
        '    "Thursday": ["task", "task"],\n'
        '    "Friday": ["task", "task"],\n'
        '    "Saturday": ["task", "task"],\n'
        '    "Sunday": ["task", "task"]\n'
        "  },\n"
        '  "raw_text": "optional summary"\n'
        "}\n"
        "Prioritize near deadlines and higher priority/weak subjects first."
    )

    body: Dict[str, Any] = {
        "model": model,
        "prompt": prompt,
        "input": payload,
    }

    req = request.Request(
        api_url,
        data=json.dumps(body).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
            "X-API-Key": api_key,
        },
        method="POST",
    )

    try:
        with request.urlopen(req, timeout=60) as resp:
            raw = resp.read().decode("utf-8")
    except error.HTTPError as exc:
        raise RuntimeError(f"GenAI HTTP error: {exc.code}") from exc
    except error.URLError as exc:
        raise RuntimeError(f"GenAI connection error: {exc.reason}") from exc

    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError:
        parsed = {"raw_text": raw}

    # Provider may return already-structured payload or text content
    candidate = None
    if isinstance(parsed, dict):
        if "weekly_plan" in parsed:
            candidate = parsed
        elif isinstance(parsed.get("output"), dict):
            candidate = parsed["output"]
        elif isinstance(parsed.get("content"), str):
            candidate = _extract_json_block(parsed["content"])
        elif isinstance(parsed.get("text"), str):
            candidate = _extract_json_block(parsed["text"])
        elif "raw_text" in parsed and isinstance(parsed["raw_text"], str):
            candidate = _extract_json_block(parsed["raw_text"])

    if not candidate or "weekly_plan" not in candidate:
        raise RuntimeError("GenAI response missing weekly_plan JSON")

    return {
        "weekly_plan": candidate.get("weekly_plan", {}),
        "raw_text": candidate.get("raw_text") if isinstance(candidate, dict) else None,
    }
