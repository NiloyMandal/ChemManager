"""Tests for services/genai_service.py (Google Gemini integration)."""

import json
import os
import pytest
from unittest.mock import patch, MagicMock
from io import BytesIO

from services.genai_service import generate_weekly_plan, _extract_json_block


# ── _extract_json_block Tests ───────────────────────────────────────

class TestExtractJsonBlock:

    def test_raw_json(self):
        text = '{"weekly_plan": {"Monday": ["task"]}, "raw_text": "ok"}'
        result = _extract_json_block(text)
        assert result["weekly_plan"]["Monday"] == ["task"]

    def test_markdown_fenced_json(self):
        text = 'Here is the plan:\n```json\n{"weekly_plan": {"Monday": ["task"]}}\n```'
        result = _extract_json_block(text)
        assert "Monday" in result["weekly_plan"]

    def test_embedded_json_in_text(self):
        text = 'Some intro text. {"weekly_plan": {"Monday": ["study"]}} some trailing text.'
        result = _extract_json_block(text)
        assert result["weekly_plan"]["Monday"] == ["study"]

    def test_no_json_raises(self):
        with pytest.raises(ValueError, match="Could not parse JSON"):
            _extract_json_block("no json here at all")

    def test_whitespace_handling(self):
        text = '  \n  {"weekly_plan": {"Monday": ["task"]}}  \n  '
        result = _extract_json_block(text)
        assert "Monday" in result["weekly_plan"]


# ── generate_weekly_plan Tests ──────────────────────────────────────

class TestGenerateWeeklyPlan:

    SAMPLE_PAYLOAD = {
        "student_id": 1,
        "week_start": "2026-03-23",
        "week_end": "2026-03-29",
        "preferences": "Focus on math",
        "assignments": [],
    }

    VALID_RESPONSE = {
        "candidates": [{
            "content": {
                "parts": [{
                    "text": json.dumps({
                        "weekly_plan": {
                            "Monday": ["Revise algebra"],
                            "Tuesday": ["Practice geometry"],
                            "Wednesday": ["Read physics"],
                            "Thursday": ["Chemistry lab"],
                            "Friday": ["Mock test"],
                            "Saturday": ["Review"],
                            "Sunday": ["Rest"],
                        },
                        "raw_text": "Balanced plan",
                    })
                }]
            }
        }]
    }

    def _mock_urlopen(self, response_body, status=200):
        """Create a mock for urllib.request.urlopen."""
        mock_resp = MagicMock()
        mock_resp.read.return_value = json.dumps(response_body).encode("utf-8")
        mock_resp.__enter__ = lambda s: s
        mock_resp.__exit__ = MagicMock(return_value=False)
        return mock_resp

    @patch.dict(os.environ, {"GENAI_API_KEY": "test-key", "GENAI_MODEL": "gemini-2.0-flash"})
    @patch("services.genai_service.request.urlopen")
    def test_success(self, mock_urlopen):
        mock_urlopen.return_value = self._mock_urlopen(self.VALID_RESPONSE)
        result = generate_weekly_plan(self.SAMPLE_PAYLOAD)
        assert "weekly_plan" in result
        assert "Monday" in result["weekly_plan"]
        assert result["raw_text"] == "Balanced plan"

    @patch.dict(os.environ, {}, clear=True)
    def test_missing_api_key(self):
        # Ensure GENAI_API_KEY is not set
        os.environ.pop("GENAI_API_KEY", None)
        with pytest.raises(RuntimeError, match="GENAI_API_KEY is not configured"):
            generate_weekly_plan(self.SAMPLE_PAYLOAD)

    @patch.dict(os.environ, {"GENAI_API_KEY": "test-key"})
    @patch("services.genai_service.request.urlopen")
    def test_http_error(self, mock_urlopen):
        from urllib.error import HTTPError
        mock_urlopen.side_effect = HTTPError(
            url="http://test", code=429, msg="Too Many Requests",
            hdrs=None, fp=BytesIO(b"")
        )
        with pytest.raises(RuntimeError, match="Gemini HTTP error: 429"):
            generate_weekly_plan(self.SAMPLE_PAYLOAD)

    @patch.dict(os.environ, {"GENAI_API_KEY": "test-key"})
    @patch("services.genai_service.request.urlopen")
    def test_connection_error(self, mock_urlopen):
        from urllib.error import URLError
        mock_urlopen.side_effect = URLError(reason="Connection refused")
        with pytest.raises(RuntimeError, match="Gemini connection error"):
            generate_weekly_plan(self.SAMPLE_PAYLOAD)

    @patch.dict(os.environ, {"GENAI_API_KEY": "test-key"})
    @patch("services.genai_service.request.urlopen")
    def test_invalid_response_format(self, mock_urlopen):
        bad_response = {"candidates": [{"content": {}}]}
        mock_urlopen.return_value = self._mock_urlopen(bad_response)
        with pytest.raises(RuntimeError, match="Invalid Gemini response format"):
            generate_weekly_plan(self.SAMPLE_PAYLOAD)

    @patch.dict(os.environ, {"GENAI_API_KEY": "test-key"})
    @patch("services.genai_service.request.urlopen")
    def test_missing_weekly_plan_key(self, mock_urlopen):
        response = {
            "candidates": [{
                "content": {
                    "parts": [{"text": '{"some_other_key": "value"}'}]
                }
            }]
        }
        mock_urlopen.return_value = self._mock_urlopen(response)
        with pytest.raises(RuntimeError, match="Gemini response missing weekly_plan"):
            generate_weekly_plan(self.SAMPLE_PAYLOAD)

    @patch.dict(os.environ, {"GENAI_API_KEY": "test-key"})
    @patch("services.genai_service.request.urlopen")
    def test_markdown_fenced_response(self, mock_urlopen):
        """GenAI returns JSON wrapped in markdown code block."""
        plan_json = json.dumps({
            "weekly_plan": {"Monday": ["study"]},
            "raw_text": "ok",
        })
        response = {
            "candidates": [{
                "content": {
                    "parts": [{"text": f"```json\n{plan_json}\n```"}]
                }
            }]
        }
        mock_urlopen.return_value = self._mock_urlopen(response)
        result = generate_weekly_plan(self.SAMPLE_PAYLOAD)
        assert result["weekly_plan"]["Monday"] == ["study"]
