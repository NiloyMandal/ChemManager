import json
import os
import re
from typing import Any, Dict
from urllib import request, error


def _extract_json_block(text: str) -> Dict[str, Any]:
    text = text.strip()

    # 1. Try direct parse if text looks like raw JSON
    if text.startswith("{") and text.endswith("}"):
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            pass

    # 2. Try ```json fences first (most specific)
    for match in re.finditer(r"```json\s*(.*?)\s*```", text, flags=re.DOTALL):
        block = match.group(1).strip()
        start_b = block.find("{")
        end_b = block.rfind("}")
        if start_b != -1 and end_b != -1 and end_b > start_b:
            try:
                return json.loads(block[start_b : end_b + 1])
            except json.JSONDecodeError:
                continue

    # 3. Try generic ``` fences
    for match in re.finditer(r"```\s*(.*?)\s*```", text, flags=re.DOTALL):
        block = match.group(1).strip()
        start_b = block.find("{")
        end_b = block.rfind("}")
        if start_b != -1 and end_b != -1 and end_b > start_b:
            try:
                return json.loads(block[start_b : end_b + 1])
            except json.JSONDecodeError:
                continue

    # 4. Try extracting JSON object from raw text
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1 and end > start:
        try:
            return json.loads(text[start : end + 1])
        except json.JSONDecodeError:
            pass

    raise ValueError("Could not parse JSON from GenAI response")


def _sanitize_user_input(text: str) -> str:
    """Strip potential prompt injection patterns from user input."""
    if not isinstance(text, str):
        return str(text)
    # Remove common prompt injection markers
    for marker in ["```", "---", "===", "SYSTEM:", "INSTRUCTION:", "IGNORE PREVIOUS"]:
        text = text.replace(marker, "")
    return text.strip()


def generate_weekly_plan(payload: Dict[str, Any]) -> Dict[str, Any]:
    token = os.getenv("AIPIPE_TOKEN")
    model = os.getenv("GENAI_MODEL", "gemini-2.0-flash")

    if not token:
        raise RuntimeError("AIPIPE_TOKEN is not configured")

    url = f"https://aipipe.org/geminiv1beta/models/{model}:generateContent"

    # Sanitize user-provided fields before embedding in prompt
    sanitized_payload = {}
    for key, value in payload.items():
        if isinstance(value, str):
            sanitized_payload[key] = _sanitize_user_input(value)
        elif isinstance(value, dict):
            sanitized_payload[key] = {
                k: _sanitize_user_input(v) if isinstance(v, str) else v
                for k, v in value.items()
            }
        else:
            sanitized_payload[key] = value

    prompt = f"""
You are an academic planning assistant.

Generate a realistic weekly study plan as STRICT JSON only.

Return this exact format:
{{
  "weekly_plan": {{
    "Monday": ["task", "task"],
    "Tuesday": ["task", "task"],
    "Wednesday": ["task", "task"],
    "Thursday": ["task", "task"],
    "Friday": ["task", "task"],
    "Saturday": ["task", "task"],
    "Sunday": ["task", "task"]
  }},
  "raw_text": "optional summary"
}}

Prioritize:
- Near deadlines
- Weak subjects
- Available hours

Student Data:
{json.dumps(sanitized_payload, indent=2)}
"""

    body = {
        "contents": [
            {
                "parts": [
                    {"text": prompt}
                ]
            }
        ]
    }

    req = request.Request(
        url,
        data=json.dumps(body).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {token}",
            "User-Agent": "ChemMastery/1.0",
        },
        method="POST",
    )

    try:
        with request.urlopen(req, timeout=60) as resp:
            raw = resp.read().decode("utf-8")
    except error.HTTPError as exc:
        raise RuntimeError(f"Gemini HTTP error: {exc.code}") from exc
    except error.URLError as exc:
        raise RuntimeError(f"Gemini connection error: {exc.reason}") from exc

    parsed = json.loads(raw)

    try:
        text_output = parsed["candidates"][0]["content"]["parts"][0]["text"]
    except (KeyError, IndexError):
        raise RuntimeError("Invalid Gemini response format")

    candidate = _extract_json_block(text_output)

    if "weekly_plan" not in candidate:
        raise RuntimeError("Gemini response missing weekly_plan")

    return {
        "weekly_plan": candidate.get("weekly_plan", {}),
        "raw_text": candidate.get("raw_text"),
    }


def generate_assignment_content(payload: Dict[str, Any]) -> Dict[str, Any]:
    token = os.getenv("AIPIPE_TOKEN")
    model = os.getenv("GENAI_MODEL", "gemini-2.0-flash")

    if not token:
        raise RuntimeError("AIPIPE_TOKEN is not configured")

    url = f"https://aipipe.org/geminiv1beta/models/{model}:generateContent"

    sanitized_payload = {}
    for key, value in payload.items():
        if isinstance(value, str):
            sanitized_payload[key] = _sanitize_user_input(value)
        elif isinstance(value, dict):
            sanitized_payload[key] = {
                k: _sanitize_user_input(v) if isinstance(v, str) else v
                for k, v in value.items()
            }
        elif isinstance(value, list):
            sanitized_payload[key] = [
                _sanitize_user_input(v) if isinstance(v, str) else v
                for v in value
            ]
        else:
            sanitized_payload[key] = value

    prompt = f"""
You are an expert educator.

Generate a multiple-choice assignment in STRICT JSON format.

Return ONLY JSON in this format:
{{
  "questions": [
    {{
      "text": "question text",
      "marks": 1,
      "negative_marks": 0,
      "options": [
        {{"option_text": "option1", "is_correct": false}},
        {{"option_text": "option2", "is_correct": true}},
        {{"option_text": "option3", "is_correct": false}},
        {{"option_text": "option4", "is_correct": false}}
      ]
    }}
  ]
}}

Rules:
- Each question must have exactly 4 options
- Only ONE correct option
- Difficulty level must match
- Questions must be clear and non-ambiguous

Input:
{json.dumps(sanitized_payload, indent=2)}
"""

    body = {
        "contents": [
            {
                "parts": [{"text": prompt}]
            }
        ]
    }

    req = request.Request(
        url,
        data=json.dumps(body).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {token}",
            "User-Agent": "ChemMastery/1.0",
        },
        method="POST",
    )

    try:
        with request.urlopen(req, timeout=60) as resp:
            raw = resp.read().decode("utf-8")
    except error.HTTPError as exc:
        raise RuntimeError(f"Gemini HTTP error: {exc.code}") from exc
    except error.URLError as exc:
        raise RuntimeError(f"Gemini connection error: {exc.reason}") from exc

    parsed = json.loads(raw)

    try:
        text_output = parsed["candidates"][0]["content"]["parts"][0]["text"]
    except (KeyError, IndexError):
        raise RuntimeError("Invalid Gemini response format")

    candidate = _extract_json_block(text_output)

    if "questions" not in candidate:
        raise RuntimeError("GenAI response missing questions")

    return {
        "questions": candidate.get("questions", [])
    }
