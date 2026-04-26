from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt, get_jwt_identity
from marshmallow import ValidationError as MarshmallowValidationError
from sqlalchemy.orm import selectinload

from extensions import db
from models import CoachingClass
from celery_app.celery_tasks import send_class_schedule_email
from models.user import User
from utils.datetime_utils import ensure_utc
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
    "session_link": fields.String(required=False),
    "scheduled_datetime": fields.DateTime(required=False)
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

batch_stat_model = coaching_ns.model("BatchStat", {
    "id": fields.Integer,
    "class_name": fields.String,
    "student_count": fields.Integer,
})

# =====================================================
# Marshmallow Schemas
# =====================================================

create_schema = CoachingClassCreateSchema()
response_schema = CoachingClassResponseSchema()

# =====================================================
#   Tutor Create Coaching Session
# =====================================================

@coaching_ns.route("")
class CreateCoachingClassAPI(Resource):

    @coaching_ns.expect(coaching_create_model)
    @coaching_ns.marshal_with(coaching_response_model, code=201)
    @coaching_ns.response(403, "Only tutor can create sessions")
    @jwt_required()
    def post(self):

        if get_jwt().get("role") != "teacher":
            coaching_ns.abort(403, "Only tutor can create sessions")

        try:
            data = create_schema.load(request.get_json())
        except MarshmallowValidationError as err:
            coaching_ns.abort(400, "Validation error", errors=err.messages)

        session = CoachingClass(
            class_name=data["class_name"],
            session_link=data.get("session_link"),
            scheduled_datetime=ensure_utc(data.get("scheduled_datetime")),
        )

        db.session.add(session)
        db.session.commit()

        try:
            send_class_schedule_email.delay(session.id)
        except Exception:
            pass
        return session, 201


# =====================================================
#   Helper
# =====================================================

def _serialize_class(session):
    return {
        "id": session.id,
        "class_name": session.class_name,
        "session_link": session.session_link,
        "scheduled_datetime": ensure_utc(session.scheduled_datetime).isoformat() if session.scheduled_datetime else None,
        "created_at": ensure_utc(session.created_at).isoformat() if session.created_at else None,
    }


# =====================================================
#   Student View All Sessions
# =====================================================

@coaching_ns.route("/all")
class ListCoachingClassesAPI(Resource):

    @coaching_ns.marshal_with(coaching_list_response_model)
    @jwt_required()
    def get(self):
        role = get_jwt().get("role")

        if role == "student":
            student = db.session.get(User, int(get_jwt_identity()))
            if student and student.class_id:
                sessions = CoachingClass.query.filter_by(id=student.class_id).order_by(
                    CoachingClass.scheduled_datetime.desc()
                ).all()
            else:
                sessions = []
        elif role == "parent":
            parent = db.session.get(User, int(get_jwt_identity()))
            child_class_ids = {c.class_id for c in (parent.children if parent else []) if c.class_id}
            if child_class_ids:
                sessions = CoachingClass.query.filter(
                    CoachingClass.id.in_(child_class_ids)
                ).order_by(CoachingClass.scheduled_datetime.desc()).all()
            else:
                sessions = []
        else:
            sessions = CoachingClass.query.order_by(
                CoachingClass.scheduled_datetime.desc()
            ).all()

        return {"sessions": [_serialize_class(s) for s in sessions]}, 200


# =====================================================
#   Get Single Session
# =====================================================

@coaching_ns.route("/<int:session_id>")
class GetCoachingClassAPI(Resource):

    @coaching_ns.marshal_with(coaching_response_model)
    @coaching_ns.response(404, "Session not found")
    @jwt_required()
    def get(self, session_id):

        session = db.session.get(CoachingClass, session_id)

        if not session:
            coaching_ns.abort(404, "Session not found")

        return _serialize_class(session), 200

    @coaching_ns.marshal_with(message_response_model)
    @coaching_ns.response(403, "Only tutor allowed")
    @coaching_ns.response(404, "Session not found")
    @jwt_required()
    def delete(self, session_id):

        if get_jwt().get("role") != "teacher":
            coaching_ns.abort(403, "Only tutor allowed")

        session = db.session.get(CoachingClass, session_id)

        if not session:
            coaching_ns.abort(404, "Session not found")

        db.session.delete(session)
        db.session.commit()

        return {"message": "Session deleted"}, 200


# =====================================================
#   Batch Student Distribution (Teacher Only)
# =====================================================

@coaching_ns.route("/stats")
class BatchStatsAPI(Resource):

    @coaching_ns.marshal_with(batch_stat_model, as_list=True)
    @jwt_required()
    def get(self):
        if get_jwt().get("role") != "teacher":
            coaching_ns.abort(403, "Only tutor allowed")

        batches = CoachingClass.query.options(
            selectinload(CoachingClass.students),
        ).all()
        stats = []
        for b in batches:
            stats.append({
                "id": b.id,
                "class_name": b.class_name,
                "student_count": len(b.students),
            })
        return stats, 200

