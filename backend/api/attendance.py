from datetime import date, datetime, timedelta, timezone
import secrets
import calendar as cal_module

from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from marshmallow import ValidationError as MarshmallowValidationError
from sqlalchemy import func

from extensions import db
from models import AttendanceSession, Attendance, User, Role, CoachingClass
from schemas.attendance_schema import (
    CreateSessionSchema,
    MarkAttendanceSchema,
    AttendanceListSchema,
    CalendarQuerySchema,
    StudentCalendarQuerySchema,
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
    "otp": fields.Integer,
    "expiry_time": fields.DateTime
})

mark_attendance_model = attendance_ns.model("MarkAttendance", {
    "otp": fields.Integer(required=True),
    "class_id": fields.Integer(required=True)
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
            attendance_ns.abort(403, "Unauthorized")

        data = create_session_schema.load(request.get_json())

        now = datetime.now(timezone.utc)

        session = AttendanceSession(
            class_id=data["class_id"],
            session_date=now.date(),
            start_time=now,
            expiry_time=now + timedelta(minutes=10),
            otp=secrets.randbelow(900000) + 100000,
            is_active=True
        )

        db.session.add(session)
        db.session.commit()

        return {
            "message": "Session created",
            "session_id": session.id,
            "otp": session.otp,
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
            attendance_ns.abort(403, "Only students can mark attendance")

        student_id = int(get_jwt_identity())

        try:
            data = mark_attendance_schema.load(request.get_json())
        except MarshmallowValidationError as err:
            attendance_ns.abort(400, "Validation error", errors=err.messages)

        # --- Brute-force protection: reject if too many failed attempts ---
        active_sessions = AttendanceSession.query.filter_by(
            class_id=data["class_id"],
            is_active=True
        ).all()

        for s in active_sessions:
            if s.failed_attempts >= 5:
                attendance_ns.abort(429, "Too many failed attempts. Session locked.")

        session = AttendanceSession.query.filter_by(
            otp=data["otp"],
            class_id=data["class_id"],
            is_active=True
        ).first()

        if not session:
            # Increment failed_attempts on all active sessions for this class
            for s in active_sessions:
                s.failed_attempts += 1
                if s.failed_attempts >= 5:
                    s.is_active = False
            db.session.commit()
            attendance_ns.abort(404, "Invalid or expired session")

        now = datetime.now(timezone.utc)
        expiry = session.expiry_time
        if expiry.tzinfo is None:
            expiry = expiry.replace(tzinfo=timezone.utc)
        if expiry < now:
            attendance_ns.abort(400, "Session expired")

        existing = Attendance.query.filter_by(
            student_id=student_id,
            session_id=session.id
        ).first()

        if existing:
            attendance_ns.abort(409, "Attendance already marked")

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
            attendance_ns.abort(403, "Unauthorized")

        session = db.session.get(AttendanceSession, session_id)

        if not session:
            attendance_ns.abort(404, "Session not found")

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
            attendance_ns.abort(403, "Unauthorized")

        session = db.session.get(AttendanceSession, session_id)

        if not session:
            attendance_ns.abort(404, "Session not found")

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


# =====================================================
# ATTENDANCE STATS (for admin overview)
# =====================================================

@attendance_ns.route("/stats")
class AttendanceStatsAPI(Resource):

    @jwt_required()
    def get(self):
        """Teacher: Get overall attendance statistics."""
        claims = get_jwt()
        if claims.get("role") != "teacher":
            attendance_ns.abort(403, "Unauthorized")

        # Total attendance sessions held
        all_sessions = AttendanceSession.query.all()
        total_sessions = len(all_sessions)
        if total_sessions == 0:
            return {"average_attendance_percent": 0, "total_sessions": 0}, 200

        # Batch query: enrolled students per class
        enrollment_counts = dict(
            db.session.query(
                User.class_id,
                func.count(User.id)
            ).filter(
                User.class_id.isnot(None)
            ).group_by(User.class_id).all()
        )

        # Batch query: present count per session
        session_ids = [s.id for s in all_sessions]
        present_counts = dict(
            db.session.query(
                Attendance.session_id,
                func.count(Attendance.id)
            ).filter(
                Attendance.session_id.in_(session_ids),
                Attendance.status == "present"
            ).group_by(Attendance.session_id).all()
        )

        # Per-session attendance %, then average across sessions
        percentages = []
        for s in all_sessions:
            enrolled = enrollment_counts.get(s.class_id, 0)
            if enrolled == 0:
                continue
            present = present_counts.get(s.id, 0)
            percentages.append((present / enrolled) * 100)

        avg_percent = round(sum(percentages) / len(percentages)) if percentages else 0

        return {
            "average_attendance_percent": avg_percent,
            "total_sessions": total_sessions,
        }, 200


# =====================================================
# Marshmallow Schemas for Calendar
# =====================================================

calendar_query_schema = CalendarQuerySchema()
student_calendar_query_schema = StudentCalendarQuerySchema()


# =====================================================
# TEACHER CALENDAR VIEW
# =====================================================

@attendance_ns.route("/calendar")
class TeacherCalendarAPI(Resource):

    @jwt_required()
    def get(self):
        """Teacher: Get monthly attendance calendar for a class."""
        claims = get_jwt()
        if claims.get("role") != "teacher":
            attendance_ns.abort(403, "Unauthorized")

        try:
            args = calendar_query_schema.load(request.args)
        except MarshmallowValidationError as err:
            attendance_ns.abort(400, "Validation error", errors=err.messages)

        class_id = args["class_id"]
        month = args["month"]
        year = args["year"]

        coaching_class = db.session.get(CoachingClass, class_id)
        if not coaching_class:
            attendance_ns.abort(404, "Class not found")

        first_day = date(year, month, 1)
        last_day_num = cal_module.monthrange(year, month)[1]
        last_day = date(year, month, last_day_num)

        sessions = AttendanceSession.query.filter(
            AttendanceSession.class_id == class_id,
            AttendanceSession.session_date >= first_day,
            AttendanceSession.session_date <= last_day,
        ).all()

        total_enrolled = User.query.filter_by(class_id=class_id).count()

        # Batch query: present counts per session (avoids N+1)
        attendance_counts = dict(
            db.session.query(
                Attendance.session_id,
                func.count(Attendance.id)
            ).filter(
                Attendance.session_id.in_([s.id for s in sessions]),
                Attendance.status == "present"
            ).group_by(Attendance.session_id).all()
        )

        session_map = {}
        for s in sessions:
            d = s.session_date.isoformat()
            present_count = attendance_counts.get(s.id, 0)
            session_map[d] = {
                "date": d,
                "has_session": True,
                "session_id": s.id,
                "total_students": total_enrolled,
                "present_count": present_count,
            }

        days = []
        for day_num in range(1, last_day_num + 1):
            d = date(year, month, day_num).isoformat()
            if d in session_map:
                days.append(session_map[d])
            else:
                days.append({"date": d, "has_session": False})

        return {
            "class_id": class_id,
            "class_name": coaching_class.class_name,
            "month": month,
            "year": year,
            "total_enrolled": total_enrolled,
            "days": days,
        }, 200


# =====================================================
# STUDENT CALENDAR VIEW
# =====================================================

@attendance_ns.route("/my-calendar")
class StudentCalendarAPI(Resource):

    @jwt_required()
    def get(self):
        """Student: Get own monthly attendance calendar."""
        claims = get_jwt()
        if claims.get("role") != "student":
            attendance_ns.abort(403, "Unauthorized")

        student_id = int(get_jwt_identity())

        try:
            args = student_calendar_query_schema.load(request.args)
        except MarshmallowValidationError as err:
            attendance_ns.abort(400, "Validation error", errors=err.messages)

        month = args["month"]
        year = args["year"]
        class_id = args.get("class_id")

        student = db.session.get(User, student_id)
        if not student:
            attendance_ns.abort(404, "Student not found")

        if class_id is None:
            class_id = student.class_id

        if not class_id:
            attendance_ns.abort(400, "No class assigned")

        if class_id != student.class_id:
            attendance_ns.abort(403, "Access denied: class does not belong to you")

        first_day = date(year, month, 1)
        last_day_num = cal_module.monthrange(year, month)[1]
        last_day = date(year, month, last_day_num)

        sessions = AttendanceSession.query.filter(
            AttendanceSession.class_id == class_id,
            AttendanceSession.session_date >= first_day,
            AttendanceSession.session_date <= last_day,
        ).all()

        session_ids = [s.id for s in sessions]
        session_date_map = {s.id: s.session_date.isoformat() for s in sessions}

        student_records = {}
        if session_ids:
            records = Attendance.query.filter(
                Attendance.student_id == student_id,
                Attendance.session_id.in_(session_ids),
            ).all()
            for r in records:
                d = session_date_map.get(r.session_id)
                if d:
                    student_records[d] = r.status

        session_dates = set()
        for s in sessions:
            session_dates.add(s.session_date.isoformat())

        days = []
        present_count = 0
        absent_count = 0
        for day_num in range(1, last_day_num + 1):
            d = date(year, month, day_num).isoformat()
            if d in session_dates:
                status = student_records.get(d, "absent")
                if status == "present":
                    present_count += 1
                else:
                    absent_count += 1
                days.append({"date": d, "status": status})
            else:
                days.append({"date": d, "status": "no_session"})

        total_sessions = len(session_dates)
        percentage = round((present_count / total_sessions) * 100) if total_sessions > 0 else 0

        cc = db.session.get(CoachingClass, class_id)

        return {
            "class_id": class_id,
            "class_name": cc.class_name if cc else "",
            "month": month,
            "year": year,
            "days": days,
            "summary": {
                "total_sessions": total_sessions,
                "present": present_count,
                "absent": absent_count,
                "percentage": percentage,
            },
        }, 200


