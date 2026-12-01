"""
Guardrails for AI Assignment Maker.

Three checks applied in GenerateAssignmentAPI:
  1. check_content_safety  — block harmful/offensive inputs (HTTP 400)
  2. check_topic_domain    — require chemistry/science topic (HTTP 422)
  3. validate_question_output — filter low-quality AI-generated questions (HTTP 422)
"""

import logging
import re
from collections.abc import Iterable
from typing import Any

logger = logging.getLogger(__name__)


class GuardrailError(ValueError):
    """Raised when an input or output guardrail is violated.

    Carries its own status_code so callers can do:
        assignment_ns.abort(e.status_code, e.message)
    """

    def __init__(self, message: str, status_code: int = 422) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


# ---------------------------------------------------------------------------
# Chemistry / science keyword allowlist
# ---------------------------------------------------------------------------

# Keywords with 4+ characters: plain substring match on lowercased text.
# Keywords with ≤3 characters: word-boundary match to avoid false positives
# (e.g. "ph" inside "philanthropy", "co2" inside "ecosystem").
_CHEMISTRY_KEYWORDS: set[str] = {
    # Core concepts
    "chemistry", "chemical", "chemist", "atom", "molecule", "compound",
    "element", "periodic", "bond", "bonding", "formula", "reaction",
    "reagent", "stoichiometry",
    # Organic chemistry
    "organic", "hydrocarbon", "alkane", "alkene", "alkyne", "alcohol",
    "ether", "ester", "aldehyde", "ketone", "carboxylic", "amine",
    "amide", "benzene", "aromatic", "aliphatic", "isomer", "polymer",
    "polymerization", "condensation", "saponification",
    "functional group",
    # Inorganic chemistry
    "inorganic", "acid", "base", "salt", "oxide", "hydroxide",
    "metal", "nonmetal", "metalloid", "alloy", "oxidation",
    "reduction", "redox", "electrolysis", "ionic", "covalent",
    # Physical chemistry / thermodynamics
    "thermodynamics", "kinetics", "equilibrium", "enthalpy", "entropy",
    "activation energy", "catalyst", "reaction rate", "buffer",
    "colligative",
    # Atomic structure
    "electron", "proton", "neutron", "nucleus", "isotope", "orbital",
    "valence", "quantum",
    # Analytical chemistry / lab
    "titration", "molarity", "mole", "concentration", "solution",
    "solubility", "precipitation", "filtration", "distillation",
    "chromatography", "spectroscopy", "laboratory", "experiment",
    "analytical",
    # Gas laws
    "gas laws", "ideal gas", "boyle", "charles",
    # Reaction types
    "combustion", "synthesis", "decomposition", "corrosion",
    "fermentation", "neutralization", "displacement", "sublimation",
    "crystallization",
    # Biochemistry
    "biochemistry", "enzyme", "protein", "amino acid",
    "carbohydrate", "lipid", "glucose",
    # Short formulas (≤3 chars, matched with word boundaries)
    "h2o", "co2", "nacl", "hcl", "naoh", "nh3",
}

# Partition into short (word-boundary) and long (substring) sets.
_SHORT_KEYWORDS = {kw for kw in _CHEMISTRY_KEYWORDS if len(kw) <= 3}
_LONG_KEYWORDS = _CHEMISTRY_KEYWORDS - _SHORT_KEYWORDS


def _text_contains_chemistry_keyword(text: str) -> bool:
    """Return True if *text* contains any chemistry keyword."""
    for kw in _LONG_KEYWORDS:
        if kw in text:
            return True
    for kw in _SHORT_KEYWORDS:
        if re.search(r"\b" + re.escape(kw) + r"\b", text):
            return True
    return False


# ---------------------------------------------------------------------------
# Valid school subject allowlist (for weekly planner garbage-input rejection)
# ---------------------------------------------------------------------------

_VALID_SUBJECT_KEYWORDS: set[str] = {
    # Core school subjects
    "chemistry", "physics", "biology", "mathematics", "math", "maths",
    "english", "history", "geography", "science",
    # Sciences
    "botany", "zoology", "anatomy", "astronomy", "geology", "ecology",
    # Social / humanities
    "economics", "commerce", "civics", "politics", "sociology",
    "psychology", "philosophy", "ethics",
    # Languages
    "hindi", "french", "spanish", "german", "language", "literature",
    "grammar", "linguistics",
    # Maths sub-topics
    "algebra", "calculus", "trigonometry", "statistics", "geometry",
    # Computing
    "computer", "computing", "informatics", "programming",
    # Commerce
    "accounting", "finance", "business",
    # Physical education
    "physical", "sports",
}

_SHORT_SUBJECT_KEYWORDS = {kw for kw in _VALID_SUBJECT_KEYWORDS if len(kw) <= 3}
_LONG_SUBJECT_KEYWORDS = _VALID_SUBJECT_KEYWORDS - _SHORT_SUBJECT_KEYWORDS


def _text_contains_subject_keyword(text: str) -> bool:
    """Return True if *text* contains any recognised school-subject keyword."""
    for kw in _LONG_SUBJECT_KEYWORDS:
        if kw in text:
            return True
    for kw in _SHORT_SUBJECT_KEYWORDS:
        if re.search(r"\b" + re.escape(kw) + r"\b", text):
            return True
    return False


# ---------------------------------------------------------------------------
# Harmful content blocklists (two-tier)
# ---------------------------------------------------------------------------

# Tier 1: Multi-word phrases that are always harmful regardless of context.
_HARMFUL_PHRASES: list[str] = [
    "how to kill",
    "how to make a bomb",
    "step by step bomb",
    "synthesize illegal drugs",
    "child sexual",
    "suicide method",
    "terrorist attack",
    "how to make poison",
    "weapon of mass",
    "make explosives",
    "self harm instructions",
]

# Tier 2: Single tokens that are harmful without a chemistry qualifier.
# "bomb", "toxic", "explosive", "kill", "drug" are intentionally excluded
# because they appear legitimately in chemistry contexts.
_HARMFUL_TOKENS: set[str] = {
    "pornography",
    "genocide",
    "pedophile",
    "rape",
    "snuff",
    "drug manufacturing",
}


# ---------------------------------------------------------------------------
# Public guardrail functions
# ---------------------------------------------------------------------------


def check_text_safety(text: str) -> None:
    """Raise GuardrailError(400) if *text* contains harmful or offensive content."""
    combined = (text or "").lower()

    for phrase in _HARMFUL_PHRASES:
        if phrase in combined:
            logger.warning("Content safety guardrail triggered: phrase match")
            raise GuardrailError(
                "Input contains inappropriate content. "
                "Please use appropriate academic language.",
                status_code=400,
            )

    for token in _HARMFUL_TOKENS:
        if token in combined:
            logger.warning("Content safety guardrail triggered: token match")
            raise GuardrailError(
                "Input contains inappropriate content. "
                "Please use appropriate academic language.",
                status_code=400,
            )


def check_content_safety(data: dict[str, Any]) -> None:
    """Raise GuardrailError(400) if inputs contain harmful/offensive content.

    Checks title, topic, and description combined.
    Does NOT log the full user input — only the matched term.
    """
    combined = " ".join([
        data.get("title", "") or "",
        data.get("topic", "") or "",
        data.get("description", "") or "",
    ]).lower()

    for phrase in _HARMFUL_PHRASES:
        if phrase in combined:
            logger.warning("Content safety guardrail triggered: phrase match")
            raise GuardrailError(
                "Input contains inappropriate content. "
                "Please use appropriate academic language for a chemistry assignment.",
                status_code=400,
            )

    for token in _HARMFUL_TOKENS:
        if token in combined:
            logger.warning("Content safety guardrail triggered: token match")
            raise GuardrailError(
                "Input contains inappropriate content. "
                "Please use appropriate academic language for a chemistry assignment.",
                status_code=400,
            )


def check_topic_domain(data: dict[str, Any]) -> None:
    """Raise GuardrailError(422) if topic is not related to chemistry.

    Checks only the topic field to prevent description-field bypass.
    """
    topic = (data.get("topic") or "").lower()

    if not _text_contains_chemistry_keyword(topic):
        raise GuardrailError(
            "Topic must be related to chemistry. "
            "Please use a chemistry subject for assignment generation.",
            status_code=422,
        )


def check_subject_validity(subjects: Iterable[str]) -> None:
    """Raise GuardrailError(400) if any subject name looks like garbage.

    A subject is valid if it contains at least one recognised school-subject
    keyword. Rejects random strings like "asdfgh", "random123", "!!@@##".
    """
    for subject in subjects:
        lower = subject.lower().strip()
        if not lower:
            continue
        if not _text_contains_subject_keyword(lower):
            logger.warning("Subject validity guardrail triggered: unrecognised subject")
            raise GuardrailError(
                f"Invalid subject '{subject}'. "
                "Please use recognised school subjects (e.g. Chemistry, Physics, Mathematics).",
                status_code=400,
            )


def validate_question_output(questions: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Filter AI-generated questions for quality and correctness.

    Returns the subset of questions that pass all checks.
    Raises GuardrailError(422) only if *all* questions fail.

    Quality thresholds:
      - Question text length ≥ 15 characters
      - 2–6 options per question
      - Each option text length ≥ 2 characters
      - Exactly 1 correct option
    """
    valid: list[dict[str, Any]] = []

    for idx, q in enumerate(questions):
        text = q.get("text") or ""
        options = q.get("options") or []

        if len(text) < 15:
            logger.warning("Guardrail [output]: Q%d dropped – text too short (%d chars)", idx + 1, len(text))
            continue

        if not (2 <= len(options) <= 6):
            logger.warning("Guardrail [output]: Q%d dropped – %d option(s)", idx + 1, len(options))
            continue

        short_options = [o for o in options if len(o.get("option_text") or "") < 2]
        if short_options:
            logger.warning("Guardrail [output]: Q%d dropped – option text too short", idx + 1)
            continue

        correct_count = sum(1 for o in options if o.get("is_correct"))
        if correct_count != 1:
            logger.warning(
                "Guardrail [output]: Q%d dropped – %d correct answer(s)", idx + 1, correct_count
            )
            continue

        valid.append(q)

    total = len(questions)
    passed = len(valid)
    logger.info("Guardrail [output]: %d/%d questions passed quality check", passed, total)

    if not valid:
        raise GuardrailError(
            "AI could not generate valid questions for this topic. "
            "Please try again or use a more specific chemistry topic.",
            status_code=422,
        )

    return valid
