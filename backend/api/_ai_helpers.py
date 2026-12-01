"""Shared error-mapping helper for AI-powered Flask-RESTX endpoints."""

import logging

from services.genai_service import GenAIAuthenticationError, GeminiRateLimitError
from services.guardrails import GuardrailError

logger = logging.getLogger(__name__)


def run_ai_with_abort(ns, fn, *args, **kwargs):
    """Execute an AI service function and map domain/provider errors to HTTP responses."""
    try:
        return fn(*args, **kwargs)
    except GuardrailError as exc:
        ns.abort(exc.status_code, exc.message)
    except GenAIAuthenticationError:
        ns.abort(502, "AI provider authentication failed. Check AIPIPE_TOKEN.")
    except GeminiRateLimitError:
        logger.warning("AI provider rate limited")
        ns.abort(429, "AI service is rate limited. Please try again in a minute.")
    except RuntimeError as exc:
        if "AIPIPE_TOKEN is not configured" in str(exc):
            ns.abort(503, "AI service is not configured.")
        logger.exception("AI runtime error")
        ns.abort(502, "AI service failed to generate a valid response.")
    except ValueError:
        logger.exception("AI response validation/parse error")
        ns.abort(502, "AI service failed to generate a valid response.")
    except Exception:
        logger.exception("Unexpected AI failure")
        ns.abort(502, "AI service failed to generate a valid response.")
