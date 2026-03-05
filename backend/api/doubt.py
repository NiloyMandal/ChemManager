from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from datetime import datetime, timezone

from extensions import db
from models import Doubt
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
    "created_at": fields.DateTime,
    "replied_at": fields.DateTime
})

doubt_list_pending_model = doubt_ns.model("PendingDoubtListResponse", {
    "pending_doubts": fields.List(fields.Nested(doubt_response_model))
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

@doubt_ns.route("/")
class CreateDoubtAPI(Resource):

    @doubt_ns.expect(doubt_create_model)
    @doubt_ns.marshal_with(doubt_response_model, code=201)
    @doubt_ns.response(403, "Only students can post doubts")
    @jwt_required()
    def post(self):

        if get_jwt().get("role") != "student":
            return {"message": "Only students can post doubts"}, 403

        data = create_schema.load(request.get_json())

        doubt = Doubt(
            question_text=data["question_text"],
            student_id=int(get_jwt_identity()),
            status="pending"
        )

        db.session.add(doubt)
        db.session.commit()

        return response_schema.dump(doubt), 201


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
            return {"message": "Only tutor allowed"}, 403

        doubts = Doubt.query.filter_by(status="pending").all()

        return {
            "pending_doubts": [
                response_schema.dump(d)
                for d in doubts
            ]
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
            return {"message": "Only tutor allowed"}, 403

        doubt = Doubt.query.get(doubt_id)

        if not doubt:
            return {"message": "Doubt not found"}, 404

        data = reply_schema.load(request.get_json())

        doubt.tutor_reply = data["tutor_reply"]
        doubt.status = "resolved"
        doubt.replied_at = datetime.now(timezone.utc)
        doubt.tutor_id = int(get_jwt_identity())

        db.session.commit()

        return response_schema.dump(doubt), 200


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
            return {"message": "Only students allowed"}, 403

        doubts = Doubt.query.filter_by(
            student_id=int(get_jwt_identity())
        ).all()

        return {
            "my_doubts": [
                response_schema.dump(d)
                for d in doubts
            ]
        }, 200

