from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from sqlalchemy.orm import selectinload

from extensions import db
from models import Announcement, User, CoachingClass
from celery_app.celery_tasks import send_announcement_emails
from services.genai_service import draft_announcement
from services.guardrails import check_text_safety
from api._ai_helpers import run_ai_with_abort
from utils.datetime_utils import ensure_utc
from schemas.announcement_schema import (
    AnnouncementCreateSchema,
    AnnouncementResponseSchema,
)

announcement_ns = Namespace("announcements", description="Announcement APIs")

# =====================================================
# RESTX MODELS (Documentation Only)
# =====================================================

announcement_model = announcement_ns.model(
    "AnnouncementResponse",
    {
        "id": fields.Integer,
        "title": fields.String,
        "body": fields.String,
        "batch_id": fields.Integer,
        "batch_name": fields.String,
        "created_by": fields.Integer,
        "author_name": fields.String,
        "created_at": fields.DateTime,
    },
)

create_announcement_model = announcement_ns.model(
    "CreateAnnouncement",
    {
        "title": fields.String(required=True),
        "body": fields.String,
        "batch_id": fields.Integer(description="Optional batch/class ID"),
    },
)

message_response_model = announcement_ns.model(
    "MessageResponse", {"message": fields.String}
)

# =====================================================
# Marshmallow Schemas
# =====================================================

create_schema = AnnouncementCreateSchema()
response_schema = AnnouncementResponseSchema()

# =====================================================
# Helper
# =====================================================


def _serialize(ann):
    return {
        "id": ann.id,
        "title": ann.title,
        "body": ann.body or "",
        "batch_id": ann.batch_id,
        "batch_name": ann.batch.class_name if ann.batch else None,
        "created_by": ann.created_by,
        "author_name": ann.author.name if ann.author else "Unknown",
        "created_at": ensure_utc(ann.created_at).isoformat() if ann.created_at else None,
    }


# =====================================================
# LIST  /  CREATE
# =====================================================


@announcement_ns.route("")
class AnnouncementListAPI(Resource):

    @announcement_ns.doc(security="Bearer")
    @announcement_ns.response(200, "Success", [announcement_model])
    @jwt_required()
    def get(self):
        """
        List announcements visible to the current user.
        - Teacher sees all.
        - Student sees global + their batch.
        - Parent sees global + children's batches.
        """
        jwt_data = get_jwt()
        role = jwt_data.get("role")
        user_id = int(get_jwt_identity())

        if role == "teacher":
            anns = Announcement.query.options(
                selectinload(Announcement.batch),
                selectinload(Announcement.author),
            ).order_by(
                Announcement.created_at.desc()
            ).all()
        elif role == "student":
            user = db.session.get(User, user_id)
            batch_id = user.class_id if user else None
            anns = Announcement.query.options(
                selectinload(Announcement.batch),
                selectinload(Announcement.author),
            ).filter(
                db.or_(
                    Announcement.batch_id.is_(None),
                    Announcement.batch_id == batch_id,
                )
            ).order_by(Announcement.created_at.desc()).all()
        elif role == "parent":
            parent = db.session.get(User, user_id)
            child_batch_ids = [
                c.class_id for c in (parent.children if parent else []) if c.class_id
            ]
            anns = Announcement.query.options(
                selectinload(Announcement.batch),
                selectinload(Announcement.author),
            ).filter(
                db.or_(
                    Announcement.batch_id.is_(None),
                    Announcement.batch_id.in_(child_batch_ids) if child_batch_ids else False,
                )
            ).order_by(Announcement.created_at.desc()).all()
        else:
            anns = Announcement.query.options(
                selectinload(Announcement.batch),
                selectinload(Announcement.author),
            ).filter(
                Announcement.batch_id.is_(None)
            ).order_by(Announcement.created_at.desc()).all()

        return [_serialize(a) for a in anns], 200

    @announcement_ns.doc(security="Bearer")
    @announcement_ns.expect(create_announcement_model)
    @announcement_ns.response(201, "Created", announcement_model)
    @jwt_required()
    def post(self):
        """Create a new announcement (teacher only)."""
        jwt_data = get_jwt()
        if jwt_data.get("role") != "teacher":
            announcement_ns.abort(403, "Only teachers can create announcements")

        data = create_schema.load(request.json)

        # Validate batch_id if provided
        if data.get("batch_id"):
            batch = db.session.get(CoachingClass, data["batch_id"])
            if not batch:
                announcement_ns.abort(404, "Batch not found")

        ann = Announcement(
            title=data["title"],
            body=data.get("body", ""),
            batch_id=data.get("batch_id"),
            created_by=int(get_jwt_identity()),
        )
        db.session.add(ann)
        db.session.commit()

        try:
            send_announcement_emails.delay(ann.id)
        except Exception:
            pass
        return _serialize(ann), 201


# =====================================================
# DELETE
# =====================================================


@announcement_ns.route("/<int:ann_id>")
class AnnouncementDetailAPI(Resource):

    @announcement_ns.doc(security="Bearer")
    @announcement_ns.response(200, "Success", message_response_model)
    @jwt_required()
    def delete(self, ann_id):
        """Delete an announcement (teacher only)."""
        jwt_data = get_jwt()
        if jwt_data.get("role") != "teacher":
            announcement_ns.abort(403, "Only teachers can delete announcements")

        ann = db.session.get(Announcement, ann_id)
        if not ann:
            announcement_ns.abort(404, "Announcement not found")

        if ann.created_by != int(get_jwt_identity()):
            announcement_ns.abort(403, "Cannot delete another teacher's announcement")

        db.session.delete(ann)
        db.session.commit()
        return {"message": "Announcement deleted"}, 200


@announcement_ns.route("/ai-draft")
class AIAnnouncementDraftAPI(Resource):

    @announcement_ns.doc(security="Bearer")
    @announcement_ns.response(400, "Invalid input")
    @announcement_ns.response(403, "Only teachers allowed")
    @jwt_required()
    def post(self):
        """Teacher: draft a polished announcement from brief bullet points."""
        if get_jwt().get("role") != "teacher":
            announcement_ns.abort(403, "Only teachers can draft announcements with AI")

        payload = request.get_json(silent=True) or {}
        bullets = str(payload.get("bullets") or "").strip()
        if len(bullets) < 3:
            announcement_ns.abort(400, "Provide at least 3 characters of bullet points")

        tone = str(payload.get("tone") or "formal").strip().lower()
        if tone not in ("formal", "friendly", "urgent"):
            tone = "formal"

        batch_name = "All Students (Global)"
        batch_id = payload.get("batch_id")
        if batch_id:
            batch = db.session.get(CoachingClass, int(batch_id))
            if batch:
                batch_name = batch.class_name

        def _generate():
            check_text_safety(bullets)
            return draft_announcement({
                "bullets": bullets,
                "tone": tone,
                "target_batch": batch_name,
            })

        return run_ai_with_abort(announcement_ns, _generate), 200
