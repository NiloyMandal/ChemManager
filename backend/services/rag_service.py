"""In-database retrieval helper for the syllabus-grounded AI Chemistry Tutor."""

from collections import Counter
import math
import re
from typing import Any

from extensions import db
from models import (
    Announcement,
    Assignment,
    Chemical,
    Doubt,
    Model3D,
    Question,
    Reaction,
    User,
)

_STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "can", "do", "does",
    "for", "from", "how", "in", "is", "it", "of", "on", "or", "that", "the",
    "this", "to", "what", "when", "where", "which", "who", "why", "with",
}


def _tokenize(text: str) -> list[str]:
    tokens = re.findall(r"[a-z0-9]+", (text or "").lower())
    return [t for t in tokens if len(t) >= 2 and t not in _STOPWORDS]


def _score_documents(query: str, docs: list[dict[str, Any]], top_k: int) -> list[dict[str, Any]]:
    query_tokens = _tokenize(query)
    if not query_tokens or not docs:
        return []

    doc_tokens_list = [_tokenize(f"{d['title']} {d['snippet']}") for d in docs]
    n_docs = len(docs)
    df: Counter[str] = Counter()
    for tokens in doc_tokens_list:
        for tok in set(tokens):
            df[tok] += 1

    scored: list[dict[str, Any]] = []
    q_counts = Counter(query_tokens)
    for doc, doc_tokens in zip(docs, doc_tokens_list):
        if not doc_tokens:
            continue
        tf = Counter(doc_tokens)
        score = 0.0
        for q_tok, q_freq in q_counts.items():
            if q_tok in tf:
                idf = math.log((n_docs + 1) / (df[q_tok] + 1)) + 1.0
                score += q_freq * (1.0 + math.log(tf[q_tok])) * idf
        if score > 0:
            scored.append({
                "type": doc["type"],
                "id": doc["id"],
                "title": doc["title"],
                "snippet": doc["snippet"][:360],
                "score": round(score, 3),
            })

    scored.sort(key=lambda item: item["score"], reverse=True)
    return scored[:top_k]


def retrieve_syllabus_context(
    query: str, user_id: int, role: str, top_k: int = 6
) -> list[dict[str, Any]]:
    """Retrieve relevant class/syllabus records accessible to the user without leaking answers."""
    docs: list[dict[str, Any]] = []

    # 1. Announcements visible to this user
    ann_query = Announcement.query
    if role == "student":
        user = db.session.get(User, user_id)
        batch_id = user.class_id if user else None
        ann_query = ann_query.filter(
            db.or_(Announcement.batch_id.is_(None), Announcement.batch_id == batch_id)
        )
    elif role == "parent":
        parent = db.session.get(User, user_id)
        child_batches = [c.class_id for c in (parent.children if parent else []) if c.class_id]
        ann_query = ann_query.filter(
            db.or_(
                Announcement.batch_id.is_(None),
                Announcement.batch_id.in_(child_batches) if child_batches else False,
            )
        )

    for ann in ann_query.limit(50).all():
        docs.append({
            "type": "announcement",
            "id": ann.id,
            "title": ann.title,
            "snippet": f"{ann.title}. {ann.body or ''}".strip(),
        })

    # 2. Assignment titles + question prompts (never include AnswerOption.is_correct!)
    assn_query = Assignment.query
    if role == "student":
        user = db.session.get(User, user_id)
        batch_id = user.class_id if user else None
        assn_query = assn_query.filter(
            db.or_(Assignment.class_id.is_(None), Assignment.class_id == batch_id)
        )
    visible_assignments = assn_query.limit(50).all()
    assn_by_id = {a.id: a for a in visible_assignments}
    for assn in visible_assignments:
        docs.append({
            "type": "assignment",
            "id": assn.id,
            "title": assn.title,
            "snippet": f"Assignment (Level {assn.level}): {assn.title}",
        })

    if assn_by_id:
        questions = Question.query.filter(
            Question.assignment_id.in_(list(assn_by_id.keys()))
        ).limit(120).all()
        for q in questions:
            parent_assn = assn_by_id.get(q.assignment_id)
            docs.append({
                "type": "question",
                "id": q.id,
                "title": parent_assn.title if parent_assn else "Practice Question",
                "snippet": q.text,
            })

    # 3. Resolved Doubt Q&As (safe peer knowledge base)
    for doubt in Doubt.query.filter_by(status="resolved").limit(60).all():
        docs.append({
            "type": "doubt",
            "id": doubt.id,
            "title": (doubt.question_text or "")[:80],
            "snippet": f"Q: {doubt.question_text} A: {doubt.tutor_reply or ''}".strip(),
        })

    # 4. Virtual lab chemicals & reactions
    for chem in Chemical.query.limit(60).all():
        docs.append({
            "type": "chemical",
            "id": chem.id,
            "title": f"{chem.name} ({chem.formula or chem.slug})",
            "snippet": f"{chem.name} ({chem.formula}), type: {chem.chemical_type}, state: {chem.state}, pH: {chem.ph_value}",
        })

    for rxn in Reaction.query.limit(60).all():
        docs.append({
            "type": "reaction",
            "id": rxn.id,
            "title": rxn.equation or rxn.reactant_slugs,
            "snippet": f"{rxn.equation or rxn.reactant_slugs}: {rxn.description}",
        })

    # 5. 3D Molecular models
    for model in Model3D.query.limit(60).all():
        docs.append({
            "type": "model3d",
            "id": model.id,
            "title": model.name,
            "snippet": f"{model.name} ({model.formula or ''}): {model.description or ''}".strip(),
        })

    return _score_documents(query, docs, top_k=top_k)
