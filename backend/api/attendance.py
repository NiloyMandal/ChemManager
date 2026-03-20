from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt

from datetime import datetime, timedelta, timezone
import secrets

from extensions import db
from models import AttendanceSession, Attendance
from schemas.attendance_schema import (
    CreateSessionSchema,
    MarkAttendanceSchema,
    AttendanceListSchema
)

attendance_ns = Namespace("attendance", description="Attendance APIs")

# =====================================================
# RESTX MODELS (Documentation Only)
# =====================================================

create_session_model = attendance_ns.model("CreateSession", {
    "class_id": fields.Integer(required=True)
})

create_session_response_model = attendance_ns.model("CreateSessionResponse", {
    "message": fields.String,
    "session_id": fields.Integer,
    "qr_token": fields.String,
    "expiry_time": fields.DateTime
})

mark_attendance_model = attendance_ns.model("MarkAttendance", {
    "qr_token": fields.String(required=True)
})

attendance_record_model = attendance_ns.model("AttendanceRecord", {
    "student_id": fields.Integer,
    "student_name": fields.String,
    "status": fields.String
})

attendance_list_response_model = attendance_ns.model("AttendanceListResponse", {
    "session_id": fields.Integer,
    "attendance": fields.List(fields.Nested(attendance_record_model))
})

# =====================================================
# Marshmallow Schemas (Validation)
# =====================================================

create_session_schema = CreateSessionSchema()
mark_attendance_schema = MarkAttendanceSchema()
attendance_list_schema = AttendanceListSchema()

# =====================================================
# CREATE SESSION
# =====================================================

@attendance_ns.route("/session")
class CreateSessionAPI(Resource):

    @attendance_ns.expect(create_session_model)
    @attendance_ns.marshal_with(create_session_response_model, code=201)
    @attendance_ns.response(403, "Unauthorized")
    @jwt_required()
    def post(self):

        claims = get_jwt()
        if claims.get("role") != "teacher":
            return {"message": "Unauthorized"}, 403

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


# =====================================================
# MARK ATTENDANCE
# =====================================================

@attendance_ns.route("/mark")
class MarkAttendanceAPI(Resource):

    @attendance_ns.expect(mark_attendance_model)
    @attendance_ns.response(403, "Only students can mark attendance")
    @attendance_ns.response(404, "Invalid or expired session")
    @attendance_ns.response(409, "Attendance already marked")
    @jwt_required()
    def post(self):

        claims = get_jwt()
        if claims.get("role") != "student":
            return {"message": "Only students can mark attendance"}, 403

        student_id = int(get_jwt_identity())
        data = mark_attendance_schema.load(request.get_json())

        session = AttendanceSession.query.filter_by(
            qr_token=data["qr_token"],
            is_active=True
        ).first()

        if not session:
            return {"message": "Invalid or expired session"}, 404

        now = datetime.now(timezone.utc)
        expiry = session.expiry_time
        if expiry.tzinfo is None:
            expiry = expiry.replace(tzinfo=timezone.utc)
        if expiry < now:
            return {"message": "Session expired"}, 400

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


# =====================================================
# CLOSE SESSION
# =====================================================

@attendance_ns.route("/session/<int:session_id>/close")
class CloseSessionAPI(Resource):

    @attendance_ns.response(403, "Unauthorized")
    @attendance_ns.response(404, "Session not found")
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


# =====================================================
# VIEW ATTENDANCE
# =====================================================

@attendance_ns.route("/session/<int:session_id>")
class ViewAttendanceAPI(Resource):

    @attendance_ns.marshal_with(attendance_list_response_model)
    @attendance_ns.response(403, "Unauthorized")
    @attendance_ns.response(404, "Session not found")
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

        return result, 200


