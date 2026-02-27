from flask import request
from flask_restx import Namespace, Resource
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt

from extensions import db
from models import CoachingClass
from schemas.coaching_schema import (
    CoachingClassCreateSchema,
    CoachingClassResponseSchema
)


coaching_ns = Namespace("coaching", description="Remote Coaching Session APIs")

create_schema = CoachingClassCreateSchema()
response_schema = CoachingClassResponseSchema()


# ---------------------------------------------------
# 1️⃣ Tutor Create Coaching Session
# ---------------------------------------------------
@coaching_ns.route("/")
class CreateCoachingClassAPI(Resource):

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

        return response_schema.dump(session), 201


# ---------------------------------------------------
# 2️⃣ Student View All Sessions (Live + Recorded)
# ---------------------------------------------------
@coaching_ns.route("/all")
class ListCoachingClassesAPI(Resource):

    @jwt_required()
    def get(self):

        sessions = CoachingClass.query.order_by(
            CoachingClass.scheduled_datetime.desc()
        ).all()

        return {
            "sessions": [
                response_schema.dump(s)
                for s in sessions
            ]
        }, 200


# ---------------------------------------------------
# 3️⃣ Get Single Session
# ---------------------------------------------------
@coaching_ns.route("/<int:session_id>")
class GetCoachingClassAPI(Resource):

    @jwt_required()
    def get(self, session_id):

        session = CoachingClass.query.get(session_id)

        if not session:
            return {"message": "Session not found"}, 404

        return response_schema.dump(session), 200


# ---------------------------------------------------
# 4️⃣ Delete Session (Tutor Only)
# ---------------------------------------------------
@coaching_ns.route("/<int:session_id>")
class DeleteCoachingClassAPI(Resource):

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
