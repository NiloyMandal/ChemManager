from flask import request
from flask_restx import Namespace, Resource
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from datetime import datetime, timezone

from extensions import db, get_user_id
from models import Doubt

doubt_ns = Namespace("doubts", description="Doubt Clearing APIs")


# ---------------------------------------------------
# 1️⃣ Student Posts a Doubt
# ---------------------------------------------------
@doubt_ns.route("/")
class CreateDoubtAPI(Resource):

    @jwt_required()
    def post(self):
        if get_jwt().get("role") != "student":
            return {"message": "Only students can post doubts"}, 403

        data = request.get_json()
        question_text = data.get("question_text")

        if not question_text:
            return {"message": "question_text is required"}, 400

        doubt = Doubt(
            question_text=question_text,
            student_id=get_user_id(),
            status="pending"
        )

        db.session.add(doubt)
        db.session.commit()

        return {"message": "Doubt posted successfully", "doubt_id": doubt.id}, 201


# ---------------------------------------------------
# 2️⃣ Teacher Views All Pending Doubts
# ---------------------------------------------------
@doubt_ns.route("/pending")
class PendingDoubtsAPI(Resource):

    @jwt_required()
    def get(self):
        if get_jwt().get("role") != "teacher":
            return {"message": "Only teachers can view pending doubts"}, 403

        doubts = Doubt.query.filter_by(status="pending").all()

        return {
            "doubts": [
                {
                    "id": d.id,
                    "question_text": d.question_text,
                    "student_id": d.student_id,
                    "created_at": d.created_at.isoformat()
                }
                for d in doubts
            ]
        }, 200


# ---------------------------------------------------
# 3️⃣ Teacher Replies to a Doubt
# ---------------------------------------------------
@doubt_ns.route("/<int:doubt_id>/reply")
class ReplyDoubtAPI(Resource):

    @jwt_required()
    def put(self, doubt_id):
        if get_jwt().get("role") != "teacher":
            return {"message": "Only teachers can reply to doubts"}, 403

        doubt = Doubt.query.get(doubt_id)
        if not doubt:
            return {"message": "Doubt not found"}, 404

        data = request.get_json()
        reply = data.get("reply")

        if not reply:
            return {"message": "reply is required"}, 400

        doubt.tutor_reply = reply
        doubt.tutor_id = get_user_id()
        doubt.status = "resolved"

        db.session.commit()

        return {"message": "Reply posted successfully"}, 200


# ---------------------------------------------------
# 4️⃣ Student Views Their Own Doubts
# ---------------------------------------------------
@doubt_ns.route("/my")
class MyDoubtsAPI(Resource):

    @jwt_required()
    def get(self):
        if get_jwt().get("role") != "student":
            return {"message": "Only students can view their doubts"}, 403

        student_id = get_user_id()
        doubts = Doubt.query.filter_by(student_id=student_id).all()

        return {
            "doubts": [
                {
                    "id": d.id,
                    "question_text": d.question_text,
                    "status": d.status,
                    "tutor_reply": d.tutor_reply,
                    "created_at": d.created_at.isoformat()
                }
                for d in doubts
            ]
        }, 200
