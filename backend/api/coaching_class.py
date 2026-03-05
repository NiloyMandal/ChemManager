from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt

from extensions import db
from models import CoachingClass
from schemas.coaching_schema import (
    CoachingClassCreateSchema,
    CoachingClassResponseSchema
)

coaching_ns = Namespace("coaching", description="Remote Coaching Session APIs")

# =====================================================
# RESTX MODELS (Documentation Only)
# =====================================================

coaching_create_model = coaching_ns.model("CoachingCreate", {
    "class_name": fields.String(required=True),
    "session_link": fields.String(required=True),
    "scheduled_datetime": fields.DateTime(required=True)
})

coaching_response_model = coaching_ns.model("CoachingResponse", {
    "id": fields.Integer,
    "class_name": fields.String,
    "session_link": fields.String,
    "scheduled_datetime": fields.DateTime,
    "created_at": fields.DateTime
})

coaching_list_response_model = coaching_ns.model("CoachingListResponse", {
    "sessions": fields.List(fields.Nested(coaching_response_model))
})

message_response_model = coaching_ns.model("MessageResponse", {
    "message": fields.String
})

# =====================================================
# Marshmallow Schemas
# =====================================================

create_schema = CoachingClassCreateSchema()
response_schema = CoachingClassResponseSchema()

# =====================================================
#   Tutor Create Coaching Session
# =====================================================

@coaching_ns.route("/")
class CreateCoachingClassAPI(Resource):

    @coaching_ns.expect(coaching_create_model)
    @coaching_ns.marshal_with(coaching_response_model, code=201)
    @coaching_ns.response(403, "Only tutor can create sessions")
    @jwt_required()
    def post(self):

        if get_jwt().get("role") != "teacher":
            return {"message": "Only tutor can create sessions"}, 403

        data = create_schema.load(request.get_json())

        session = CoachingClass(
            class_name=data["class_name"],
            session_link=data["session_link"],
            scheduled_datetime=data["scheduled_datetime"]
        )

        db.session.add(session)
        db.session.commit()

        return session, 201


# =====================================================
#   Student View All Sessions
# =====================================================

@coaching_ns.route("/all")
class ListCoachingClassesAPI(Resource):

    @coaching_ns.marshal_with(coaching_list_response_model)
    @jwt_required()
    def get(self):

        sessions = CoachingClass.query.order_by(
            CoachingClass.scheduled_datetime.desc()
        ).all()

        return {"sessions": sessions}, 200


# =====================================================
#   Get Single Session
# =====================================================

@coaching_ns.route("/<int:session_id>")
class GetCoachingClassAPI(Resource):

    @coaching_ns.marshal_with(coaching_response_model)
    @coaching_ns.response(404, "Session not found")
    @jwt_required()
    def get(self, session_id):

        session = CoachingClass.query.get(session_id)

        if not session:
            return {"message": "Session not found"}, 404

        return session, 200


# =====================================================
#   Delete Session (Tutor Only)
# =====================================================

@coaching_ns.route("/<int:session_id>")
class DeleteCoachingClassAPI(Resource):

    @coaching_ns.marshal_with(message_response_model)
    @coaching_ns.response(403, "Only tutor allowed")
    @coaching_ns.response(404, "Session not found")
    @jwt_required()
    def delete(self, session_id):

        if get_jwt().get("role") != "teacher":
            return {"message": "Only tutor allowed"}, 403

        session = CoachingClass.query.get(session_id)

        if not session:
            return {"message": "Session not found"}, 404

        db.session.delete(session)
        db.session.commit()

        return {"message": "Session deleted"}, 200

