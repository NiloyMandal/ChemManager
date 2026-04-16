from datetime import date, datetime, timedelta, timezone
import secrets
import calendar as cal_module

from flask import request, current_app
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from marshmallow import ValidationError as MarshmallowValidationError
from sqlalchemy import func
from sqlalchemy.orm import selectinload

from extensions import db
from utils.datetime_utils import to_ist_iso

# BUG-014 fix: Per-student rate limiting to prevent class-wide DoS lockout.
# Stored in app.extensions to be scoped per app instance (test-safe).
_OTP_FAIL_WINDOW = timedelta(minutes=10)
_OTP_FAIL_LIMIT = 5


def _get_fail_tracker():
    """Get or create the per-student fail tracker scoped to the current Flask app."""
    if "otp_fail_tracker" not in current_app.extensions:
        current_app.extensions["otp_fail_tracker"] = {}
    return current_app.extensions["otp_fail_tracker"]


def _is_student_rate_limited(student_id: int, class_id: int) -> bool:
    """Return True if student exceeded OTP attempt limit within the time window."""
    tracker = _get_fail_tracker()
    key = (student_id, class_id)
    now = datetime.now(timezone.utc)
    timestamps = tracker.get(key, [])
    # Keep only timestamps within the window
    valid = [t for t in timestamps if now - t < _OTP_FAIL_WINDOW]
    tracker[key] = valid
    return len(valid) >= _OTP_FAIL_LIMIT


def _record_otp_failure(student_id: int, class_id: int) -> None:
    """Record an OTP failure for a student."""
    tracker = _get_fail_tracker()
    key = (student_id, class_id)
    now = datetime.now(timezone.utc)
    timestamps = tracker.get(key, [])
    timestamps.append(now)
    tracker[key] = timestamps
from models import AttendanceSession, Attendance, User, Role, CoachingClass
from models.schedule import WeeklySchedule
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

close_session_response_model = attendance_ns.model("CloseSessionResponse", {
    "message": fields.String,
    "present_count": fields.Integer,
    "absent_count": fields.Integer,
})

stats_response_model = attendance_ns.model("AttendanceStatsResponse", {
    "average_attendance_percent": fields.Integer,
    "total_sessions": fields.Integer,
})

# =====================================================
# Marshmallow Schemas (Validation)
# =====================================================

create_session_schema = CreateSessionSchema()
mark_attendance_schema = MarkAttendanceSchema()
attendance_list_schema = AttendanceListSchema()

# =====================================================
# TODAY'S SCHEDULE (for starting sessions from schedule)
# =====================================================

@attendance_ns.route("/today-schedule")
class TodayScheduleAPI(Resource):

    @jwt_required()
    def get(self):
        """Teacher: Get today's scheduled classes with mapped class_ids."""
        claims = get_jwt()
        if claims.get("role") != "teacher":
            attendance_ns.abort(403, "Unauthorized")

        today_name = datetime.now(timezone.utc).strftime("%A")
        schedules = WeeklySchedule.query.filter_by(day=today_name).all()

        if not schedules:
            return {"schedule": []}, 200

        # Map batch names to CoachingClass ids
        batch_names = list({s.batch for s in schedules if s.batch})
        coaching_classes = CoachingClass.query.filter(
            CoachingClass.class_name.in_(batch_names)
        ).all() if batch_names else []
        batch_to_id = {cc.class_name: cc.id for cc in coaching_classes}

        result = []
        for s in schedules:
            class_id = batch_to_id.get(s.batch)
            result.append({
                "id": s.id,
                "subject": s.subject,
                "batch": s.batch,
                "time_start": s.time_start,
                "time_end": s.time_end,
                "teacher": s.teacher,
                "room": s.room,
                "class_id": class_id,
            })

        return {"schedule": result}, 200


# =====================================================
# ACTIVE SESSION (restore OTP on page reload)
# =====================================================

@attendance_ns.route("/active-session")
class ActiveSessionAPI(Resource):

    @jwt_required()
    def get(self):
        """Teacher: Get currently active attendance session (if any)."""
        claims = get_jwt()
        if claims.get("role") != "teacher":
            attendance_ns.abort(403, "Unauthorized")

        active = AttendanceSession.query.filter_by(is_active=True)
        class_id = request.args.get("class_id", type=int)
        if class_id is not None:
            active = active.filter_by(class_id=class_id)
        active = active.order_by(
            AttendanceSession.start_time.desc()
        ).first()

        if not active:
            return {"active_session": None}, 200

        cc = db.session.get(CoachingClass, active.class_id)

        return {
            "active_session": {
                "session_id": active.id,
                "otp": active.otp,
                "expiry_time": to_ist_iso(active.expiry_time) if active.expiry_time else None,
                "class_id": active.class_id,
                "class_name": cc.class_name if cc else "",
                "start_time": to_ist_iso(active.start_time) if active.start_time else None,
            }
        }, 200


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

        # Verify student belongs to this class
        student = db.session.get(User, student_id)
        if not student or student.class_id != data["class_id"]:
            attendance_ns.abort(403, "Not enrolled in this class")

        # --- Brute-force protection: per-student rate limiting (BUG-014) ---
        # Only block THIS student, not the entire class
        if _is_student_rate_limited(student_id, data["class_id"]):
            attendance_ns.abort(429, "Too many failed attempts. Try again later.")

        session = AttendanceSession.query.filter_by(
            otp=data["otp"],
            class_id=data["class_id"],
            is_active=True
        ).first()

        if not session:
            _record_otp_failure(student_id, data["class_id"])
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

    @attendance_ns.marshal_with(close_session_response_model)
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

        # Auto-mark absent: find enrolled students who didn't mark present
        enrolled_students = User.query.filter_by(class_id=session.class_id).all()
        present_ids = {a.student_id for a in Attendance.query.filter_by(session_id=session_id).all()}

        for student in enrolled_students:
            if student.id not in present_ids:
                absent_record = Attendance(
                    student_id=student.id,
                    session_id=session.id,
                    date=session.session_date,
                    status="absent"
                )
                db.session.add(absent_record)

        session.is_active = False
        db.session.commit()

        absent_count = len(enrolled_students) - len(present_ids)
        return {
            "message": "Session closed",
            "present_count": len(present_ids),
            "absent_count": absent_count
        }, 200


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

        records = Attendance.query.options(
            selectinload(Attendance.student),
        ).filter_by(session_id=session_id).all()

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

    @attendance_ns.marshal_with(stats_response_model)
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


# =====================================================
# PARENT: CHILDREN ATTENDANCE CALENDAR
# =====================================================

@attendance_ns.route("/children-calendar")
class ParentChildrenCalendarAPI(Resource):

    @jwt_required()
    def get(self):
        """Parent: Get monthly attendance calendar for all children."""
        claims = get_jwt()
        if claims.get("role") != "parent":
            attendance_ns.abort(403, "Unauthorized")

        parent_id = int(get_jwt_identity())
        children = User.query.filter_by(parent_id=parent_id).all()

        if not children:
            return {"children": []}, 200

        try:
            args = student_calendar_query_schema.load(request.args)
        except MarshmallowValidationError as err:
            attendance_ns.abort(400, "Validation error", errors=err.messages)

        month = args["month"]
        year = args["year"]

        first_day = date(year, month, 1)
        last_day_num = cal_module.monthrange(year, month)[1]
        last_day = date(year, month, last_day_num)

        results = []
        for child in children:
            class_id = child.class_id
            if not class_id:
                results.append({
                    "student_id": child.id,
                    "student_name": child.name,
                    "class_name": "",
                    "days": [],
                    "summary": {"total_sessions": 0, "present": 0, "absent": 0, "percentage": 0},
                })
                continue

            sessions_qs = AttendanceSession.query.filter(
                AttendanceSession.class_id == class_id,
                AttendanceSession.session_date >= first_day,
                AttendanceSession.session_date <= last_day,
            ).all()

            session_ids = [s.id for s in sessions_qs]
            session_date_map = {s.id: s.session_date.isoformat() for s in sessions_qs}

            student_records = {}
            if session_ids:
                records = Attendance.query.filter(
                    Attendance.student_id == child.id,
                    Attendance.session_id.in_(session_ids),
                ).all()
                for r in records:
                    d = session_date_map.get(r.session_id)
                    if d:
                        student_records[d] = r.status

            session_dates = {s.session_date.isoformat() for s in sessions_qs}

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

            results.append({
                "student_id": child.id,
                "student_name": child.name,
                "class_name": cc.class_name if cc else "",
                "days": days,
                "summary": {
                    "total_sessions": total_sessions,
                    "present": present_count,
                    "absent": absent_count,
                    "percentage": percentage,
                },
            })

        return {"children": results}, 200


# =====================================================
# ALL STUDENTS ATTENDANCE (Teacher / Admin view)
# =====================================================

@attendance_ns.route("/all-students")
class AllStudentsAttendanceAPI(Resource):

    @jwt_required()
    def get(self):
        """Teacher: Get attendance percentage for every student."""
        claims = get_jwt()
        if claims.get("role") != "teacher":
            attendance_ns.abort(403, "Unauthorized")

        student_role = Role.query.filter_by(name="student").first()
        if not student_role:
            return [], 200

        students = User.query.filter_by(role_id=student_role.id).all()
        if not students:
            return [], 200

        # Total sessions per class (batch)
        sessions_per_class = dict(
            db.session.query(
                AttendanceSession.class_id,
                func.count(AttendanceSession.id),
            ).group_by(AttendanceSession.class_id).all()
        )

        # Present count per student (batch)
        student_ids = [s.id for s in students]
        present_per_student = dict(
            db.session.query(
                Attendance.student_id,
                func.count(Attendance.id),
            ).filter(
                Attendance.student_id.in_(student_ids),
                Attendance.status == "present",
            ).group_by(Attendance.student_id).all()
        )

        results = []
        for s in students:
            total = sessions_per_class.get(s.class_id, 0) if s.class_id else 0
            present = present_per_student.get(s.id, 0)
            percentage = round((present / total) * 100) if total > 0 else 0
            results.append({
                "student_id": s.id,
                "total_sessions": total,
                "present": present,
                "absent": total - present,
                "percentage": percentage,
            })

        return results, 200


