from flask import request
from flask_restx import Namespace, Resource
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt

from datetime import datetime, timedelta, timezone
import secrets

from extensions import db, get_user_id
from models import AttendanceSession, Attendance
from schemas.attendance_schema import (
    CreateSessionSchema,
    MarkAttendanceSchema,
    AttendanceListSchema
)


attendance_ns = Namespace("attendance", description="Attendance APIs")

create_session_schema = CreateSessionSchema()
mark_attendance_schema = MarkAttendanceSchema()
attendance_list_schema = AttendanceListSchema()


# ---------------- CREATE SESSION ----------------

@attendance_ns.route("/session")
class CreateSessionAPI(Resource):

    @jwt_required()
    def post(self):

        claims = get_jwt()
        if claims.get("role") != "teacher":
            return {"message": "Unauthorized"}, 403

        # Validate input using Marshmallow
        data = create_session_schema.load(request.get_json())

        now = datetime.now(timezone.utc)

        session = AttendanceSession(
            class_id=data["class_id"],
            session_date=now.date(),
            start_time=now,
            expiry_time=now + timedelta(minutes=10),
            qr_token=secrets.token_urlsafe(32),
            is_active=True
        )

        db.session.add(session)
        db.session.commit()

        return {
            "message": "Session created",
            "session_id": session.id,
            "qr_token": session.qr_token,
            "expiry_time": session.expiry_time
        }, 201


# ---------------- MARK ATTENDANCE ----------------

@attendance_ns.route("/mark")
class MarkAttendanceAPI(Resource):

    @jwt_required()
    def post(self):

        claims = get_jwt()
        if claims.get("role") != "student":
            return {"message": "Only students can mark attendance"}, 403

        student_id = get_user_id()

        # Validate input
        data = mark_attendance_schema.load(request.get_json())

        session = AttendanceSession.query.filter_by(
            qr_token=data["qr_token"],
            is_active=True
        ).first()

        if not session:
            return {"message": "Invalid or expired session"}, 404

        if session.expiry_time < datetime.now(timezone.utc):
            return {"message": "Session expired"}, 400

        # Prevent duplicate attendance
        existing = Attendance.query.filter_by(
            student_id=student_id,
            session_id=session.id
        ).first()

        if existing:
            return {"message": "Attendance already marked"}, 409

        attendance = Attendance(
            student_id=student_id,
            session_id=session.id,
            date=session.session_date,
            status="present"
        )

        db.session.add(attendance)
        db.session.commit()

        return {"message": "Attendance marked successfully"}, 200


# ---------------- CLOSE SESSION ----------------

@attendance_ns.route("/session/<int:session_id>/close")
class CloseSessionAPI(Resource):

    @jwt_required()
    def put(self, session_id):

        claims = get_jwt()
        if claims.get("role") != "teacher":
            return {"message": "Unauthorized"}, 403

        session = AttendanceSession.query.get(session_id)

        if not session:
            return {"message": "Session not found"}, 404

        session.is_active = False
        db.session.commit()

        return {"message": "Session closed"}, 200


# ---------------- VIEW ATTENDANCE ----------------

@attendance_ns.route("/session/<int:session_id>")
class ViewAttendanceAPI(Resource):

    @jwt_required()
    def get(self, session_id):

        claims = get_jwt()
        if claims.get("role") != "teacher":
            return {"message": "Unauthorized"}, 403

        session = AttendanceSession.query.get(session_id)

        if not session:
            return {"message": "Session not found"}, 404

        records = Attendance.query.filter_by(session_id=session_id).all()

        attendance_data = [
            {
                "student_id": record.student_id,
                "student_name": record.student.name,
                "status": record.status
            }
            for record in records
        ]

        result = {
            "session_id": session_id,
            "attendance": attendance_data
        }

        return attendance_list_schema.dump(result), 200

