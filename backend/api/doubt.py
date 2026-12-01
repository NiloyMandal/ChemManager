from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from datetime import datetime, timezone
from marshmallow import ValidationError as MarshmallowValidationError

from extensions import db
from models import Doubt
from celery_app.celery_tasks import send_doubt_reply_email
from services.genai_service import generate_doubt_draft_reply, generate_doubt_hint
from services.guardrails import check_text_safety
from api._ai_helpers import run_ai_with_abort
from schemas.doubt_schema import (
    DoubtCreateSchema,
    DoubtReplySchema,
    DoubtResponseSchema
)

doubt_ns = Namespace("doubts", description="Digital Doubt Clearing APIs")

# =====================================================
# RESTX MODELS (Documentation Only)
# =====================================================

doubt_create_model = doubt_ns.model("DoubtCreate", {
    "question_text": fields.String(required=True)
})

doubt_reply_model = doubt_ns.model("DoubtReply", {
    "tutor_reply": fields.String(required=True)
})

doubt_response_model = doubt_ns.model("DoubtResponse", {
    "id": fields.Integer,
    "question_text": fields.String,
    "tutor_reply": fields.String,
    "status": fields.String,
    "student_name": fields.String,
    "created_at": fields.DateTime,
    "replied_at": fields.DateTime
})

doubt_list_pending_model = doubt_ns.model("PendingDoubtListResponse", {
    "pending_doubts": fields.List(fields.Nested(doubt_response_model))
})

doubt_list_all_model = doubt_ns.model("AllDoubtListResponse", {
    "doubts": fields.List(fields.Nested(doubt_response_model))
})

doubt_list_my_model = doubt_ns.model("MyDoubtListResponse", {
    "my_doubts": fields.List(fields.Nested(doubt_response_model))
})

message_response_model = doubt_ns.model("MessageResponse", {
    "message": fields.String
})

# =====================================================
# Marshmallow Schemas
# =====================================================

create_schema = DoubtCreateSchema()
reply_schema = DoubtReplySchema()
response_schema = DoubtResponseSchema()


# =====================================================
#   Student Creates Doubt
# =====================================================

@doubt_ns.route("")
class CreateDoubtAPI(Resource):

    @doubt_ns.expect(doubt_create_model)
    @doubt_ns.marshal_with(doubt_response_model, code=201)
    @doubt_ns.response(403, "Only students can post doubts")
    @jwt_required()
    def post(self):

        if get_jwt().get("role") != "student":
            doubt_ns.abort(403, "Only students can post doubts")

        try:
            data = create_schema.load(request.get_json())
        except MarshmallowValidationError as err:
            doubt_ns.abort(400, "Validation failed", errors=err.messages)

        doubt = Doubt(
            question_text=data["question_text"],
            student_id=int(get_jwt_identity()),
            status="pending"
        )

        db.session.add(doubt)
        db.session.commit()

        return doubt, 201


# =====================================================
#   Tutor Views All Pending Doubts
# =====================================================

@doubt_ns.route("/pending")
class ViewPendingDoubtsAPI(Resource):

    @doubt_ns.marshal_with(doubt_list_pending_model)
    @doubt_ns.response(403, "Only tutor allowed")
    @jwt_required()
    def get(self):

        if get_jwt().get("role") != "teacher":
            doubt_ns.abort(403, "Only tutor allowed")

        doubts = Doubt.query.filter_by(status="pending").all()

        return {
            "pending_doubts": doubts
        }, 200


# =====================================================
#   Tutor Views All Doubts (Pending + Resolved)
# =====================================================

@doubt_ns.route("/all")
class ViewAllDoubtsAPI(Resource):

    @doubt_ns.marshal_with(doubt_list_all_model)
    @doubt_ns.response(403, "Only tutor allowed")
    @jwt_required()
    def get(self):

        if get_jwt().get("role") != "teacher":
            doubt_ns.abort(403, "Only tutor allowed")

        doubts = Doubt.query.order_by(Doubt.created_at.desc()).all()

        return {
            "doubts": doubts
        }, 200


# =====================================================
#   Tutor Replies to Doubt
# =====================================================

@doubt_ns.route("/<int:doubt_id>/reply")
class ReplyDoubtAPI(Resource):

    @doubt_ns.expect(doubt_reply_model)
    @doubt_ns.marshal_with(doubt_response_model)
    @doubt_ns.response(403, "Only tutor allowed")
    @doubt_ns.response(404, "Doubt not found")
    @jwt_required()
    def put(self, doubt_id):

        if get_jwt().get("role") != "teacher":
            doubt_ns.abort(403, "Only tutor allowed")

        doubt = db.session.get(Doubt, doubt_id)

        if not doubt:
            doubt_ns.abort(404, "Doubt not found")

        try:
            data = reply_schema.load(request.get_json())
        except MarshmallowValidationError as err:
            doubt_ns.abort(400, "Validation failed", errors=err.messages)

        doubt.tutor_reply = data["tutor_reply"]
        doubt.status = "resolved"
        doubt.replied_at = datetime.now(timezone.utc)
        doubt.tutor_id = int(get_jwt_identity())

        db.session.commit()

        try:
            send_doubt_reply_email.delay(doubt.id)
        except Exception:
            pass
        return doubt, 200


# =====================================================
#   Student View Self Doubts
# =====================================================

@doubt_ns.route("/my")
class ViewMyDoubtsAPI(Resource):

    @doubt_ns.marshal_with(doubt_list_my_model)
    @doubt_ns.response(403, "Only students allowed")
    @jwt_required()
    def get(self):

        if get_jwt().get("role") != "student":
            doubt_ns.abort(403, "Only students allowed")

        doubts = Doubt.query.filter_by(
            student_id=int(get_jwt_identity())
        ).all()

        return {
            "my_doubts": doubts
        }, 200


# =====================================================
#   AI Doubt Hint & Teacher Draft Reply
# =====================================================

@doubt_ns.route("/<int:doubt_id>/ai-hint")
class AIDoubtHintAPI(Resource):

    @doubt_ns.doc(security="Bearer")
    @doubt_ns.response(403, "Forbidden")
    @doubt_ns.response(404, "Doubt not found")
    @jwt_required()
    def post(self, doubt_id):
        """Generate a preliminary AI hint for a doubt without changing its status."""
        role = get_jwt().get("role")
        user_id = int(get_jwt_identity())

        if role not in ("student", "teacher"):
            doubt_ns.abort(403, "Forbidden")

        doubt = db.session.get(Doubt, doubt_id)
        if not doubt:
            doubt_ns.abort(404, "Doubt not found")

        if role == "student" and doubt.student_id != user_id:
            doubt_ns.abort(403, "You can only request AI hints for your own doubts")

        def _generate():
            check_text_safety(doubt.question_text)
            return generate_doubt_hint(doubt.question_text)

        return run_ai_with_abort(doubt_ns, _generate), 200


@doubt_ns.route("/<int:doubt_id>/ai-draft")
class AIDoubtDraftAPI(Resource):

    @doubt_ns.doc(security="Bearer")
    @doubt_ns.response(403, "Only tutor allowed")
    @doubt_ns.response(404, "Doubt not found")
    @jwt_required()
    def post(self, doubt_id):
        """Teacher: generate an editable AI draft reply for a student's doubt."""
        if get_jwt().get("role") != "teacher":
            doubt_ns.abort(403, "Only tutor allowed")

        doubt = db.session.get(Doubt, doubt_id)
        if not doubt:
            doubt_ns.abort(404, "Doubt not found")

        student_name = doubt.student.name if doubt.student else "Student"

        def _generate():
            check_text_safety(doubt.question_text)
            return generate_doubt_draft_reply(doubt.question_text, student_name)

        return run_ai_with_abort(doubt_ns, _generate), 200

