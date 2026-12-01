from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from marshmallow import ValidationError
from sqlalchemy import or_
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import selectinload
from datetime import datetime, timedelta, timezone

from extensions import db
from models import Attendance, Meeting, Performance, User
from celery_app.celery_tasks import send_meeting_notification_email
from models.meeting import TutorAvailability
from services.genai_service import draft_ptm_notes
from services.guardrails import check_text_safety
from api._ai_helpers import run_ai_with_abort
from utils.datetime_utils import ensure_utc


def _parse_dt(value):
    """Parse an ISO-format string into a UTC-aware datetime object."""
    if isinstance(value, datetime):
        return ensure_utc(value)
    return ensure_utc(datetime.fromisoformat(str(value)))
from schemas.meeting_schema import (
    CreateMeetingSchema,
    MeetingSchema,
    MeetingCollectionSchema,
    CreateAvailabilitySchema,
    BookMeetingSchema,
    RescheduleMeetingSchema,
)

meeting_ns = Namespace("meetings", description="Meeting Scheduling APIs")

# =====================================================
# RESTX MODELS (Documentation Only)
# =====================================================

availability_model = meeting_ns.model("Availability", {
    "id": fields.Integer,
    "tutor_id": fields.Integer,
    "tutor_name": fields.String,
    "available_from": fields.DateTime,
    "available_to": fields.DateTime
})

create_availability_model = meeting_ns.model("CreateAvailability", {
    "available_from": fields.DateTime(required=True),
    "available_to": fields.DateTime(required=True)
})

availability_list_response_model = meeting_ns.model("AvailabilityListResponse", {
    "available_slots": fields.List(fields.Nested(availability_model))
})

book_meeting_model = meeting_ns.model("BookMeeting", {
    "slot_id": fields.Integer(required=True),
    "meeting_name": fields.String(required=True),
    "meeting_link": fields.String
})

create_meeting_model = meeting_ns.model("CreateMeeting", {
    "meeting_name": fields.String(required=True),
    "scheduled_at": fields.DateTime(required=True),
    "participant_id": fields.Integer(required=True),
    "meeting_link": fields.String,
    "duration_minutes": fields.Integer
})

meeting_model = meeting_ns.model("Meeting", {
    "id": fields.Integer,
    "meeting_name": fields.String,
    "scheduled_at": fields.DateTime,
    "duration_minutes": fields.Integer,
    "status": fields.String,
    "meeting_link": fields.String,
    "notes": fields.String,
    "organizer_name": fields.String,
    "participant_name": fields.String,
    "counterpart_name": fields.String,
})

meeting_list_response_model = meeting_ns.model("MeetingListResponse", {
    "meetings": fields.List(fields.Nested(meeting_model))
})

message_response_model = meeting_ns.model("MessageResponse", {
    "message": fields.String
})

notes_update_response_model = meeting_ns.model("NotesUpdateResponse", {
    "message": fields.String,
    "notes": fields.String,
})

# =====================================================
# Marshmallow Schemas
# =====================================================

create_meeting_schema = CreateMeetingSchema()
meeting_schema = MeetingSchema()
meeting_collection_schema = MeetingCollectionSchema()
create_availability_schema = CreateAvailabilitySchema()
book_meeting_schema = BookMeetingSchema()
reschedule_meeting_schema = RescheduleMeetingSchema()

# =====================================================
# Helper: auto-complete past meetings
# =====================================================

def _auto_complete_past_meetings():
    """Mark meetings as completed if their scheduled_at + duration has passed."""
    now = datetime.now(timezone.utc)
    scheduled = Meeting.query.filter_by(status="scheduled").all()
    changed = False
    for m in scheduled:
        end_time = m.scheduled_at
        if end_time.tzinfo is None:
            end_time = end_time.replace(tzinfo=timezone.utc)
        end_time = end_time + timedelta(minutes=m.duration_minutes or 15)
        if end_time < now:
            m.status = "completed"
            changed = True
    if changed:
        db.session.commit()


# =====================================================
# Create Tutor Availability Slot (Teacher Only)
# =====================================================

@meeting_ns.route("/availability")
class CreateAvailabilityAPI(Resource):

    @meeting_ns.expect(create_availability_model)
    @meeting_ns.marshal_with(message_response_model, code=201)
    @meeting_ns.response(403, "Only tutor can create availability slots")
    @meeting_ns.response(400, "available_from and available_to required")
    @jwt_required()
    def post(self):

        if get_jwt().get("role") != "teacher":
            meeting_ns.abort(403, "Only tutor can create availability slots")

        try:
            data = create_availability_schema.load(request.get_json())
        except ValidationError as err:
            meeting_ns.abort(400, "Validation error", errors=err.messages)

        slot = TutorAvailability(
            tutor_id=int(get_jwt_identity()),
            available_from=ensure_utc(data["available_from"]),
            available_to=ensure_utc(data["available_to"])
        )

        db.session.add(slot)
        db.session.commit()

        return {"message": "Availability slot created successfully"}, 201


# =====================================================
# List Available Slots
# =====================================================

@meeting_ns.route("/availability/list")
class ListAvailabilityAPI(Resource):

    @meeting_ns.marshal_with(availability_list_response_model)
    @jwt_required()
    def get(self):

        slots = TutorAvailability.query.options(
            selectinload(TutorAvailability.tutor),
        ).filter_by(is_booked=False).all()

        result = []
        for s in slots:
            result.append({
                "id": s.id,
                "tutor_id": s.tutor_id,
                "tutor_name": s.tutor.name if s.tutor else "Unknown",
                "available_from": ensure_utc(s.available_from).isoformat() if s.available_from else None,
                "available_to": ensure_utc(s.available_to).isoformat() if s.available_to else None
            })

        return {"available_slots": result}, 200


# =====================================================
# Book Meeting
# =====================================================

@meeting_ns.route("/book")
class BookMeetingAPI(Resource):

    @meeting_ns.expect(book_meeting_model)
    @meeting_ns.marshal_with(message_response_model, code=201)
    @meeting_ns.response(400, "Invalid request")
    @jwt_required()
    def post(self):

        try:
            data = book_meeting_schema.load(request.get_json())
        except ValidationError as err:
            meeting_ns.abort(400, "Validation error", errors=err.messages)

        slot_id = data["slot_id"]
        meeting_name = data["meeting_name"]
        meeting_link = data.get("meeting_link")

        # Use SELECT ... FOR UPDATE to prevent double-booking race condition
        slot = db.session.get(TutorAvailability, slot_id, with_for_update=True)

        if not slot or slot.is_booked:
            meeting_ns.abort(400, "Invalid or already booked slot")

        if not slot.available_from:
            meeting_ns.abort(400, "Slot has no scheduled start time")

        if not slot.tutor_id or not db.session.get(User, slot.tutor_id):
            meeting_ns.abort(400, "Slot tutor is no longer available")

        # Calculate duration from slot range
        duration = 15
        if slot.available_from and slot.available_to:
            diff = (slot.available_to - slot.available_from).total_seconds() / 60
            if diff > 0:
                duration = int(diff)

        try:
            organizer_id = int(get_jwt_identity())
        except (TypeError, ValueError):
            meeting_ns.abort(401, "Invalid user identity")

        meeting = Meeting(
            meeting_name=meeting_name,
            scheduled_at=ensure_utc(slot.available_from),
            duration_minutes=duration,
            meeting_link=meeting_link,
            organizer_id=organizer_id,
            participant_id=slot.tutor_id,
            status="scheduled"
        )

        slot.is_booked = True

        try:
            db.session.add(meeting)
            db.session.commit()
        except SQLAlchemyError:
            db.session.rollback()
            meeting_ns.abort(500, "Failed to book meeting")

        # Notification should never block successful booking creation.
        try:
            send_meeting_notification_email.delay(meeting.id)
        except Exception:
            pass

        return {"message": "Meeting booked successfully"}, 201


# =====================================================
# Tutor Directly Schedule Meeting
# =====================================================

@meeting_ns.route("")
class CreateMeetingAPI(Resource):

    @meeting_ns.expect(create_meeting_model)
    @meeting_ns.marshal_with(message_response_model, code=201)
    @meeting_ns.response(403, "Only tutor can create meetings directly")
    @meeting_ns.response(400, "Required fields missing")
    @jwt_required()
    def post(self):

        if get_jwt().get("role") != "teacher":
            meeting_ns.abort(403, "Only tutor can create meetings directly")

        data = create_meeting_schema.load(request.get_json())

        meeting_name = data.get("meeting_name")
        scheduled_at = data.get("scheduled_at")
        participant_id = data.get("participant_id")
        meeting_link = data.get("meeting_link")
        duration = data.get("duration_minutes", 15)

        if not meeting_name or not scheduled_at or not participant_id:
            meeting_ns.abort(400, "Required fields missing")

        # Validate participant exists
        participant = db.session.get(User, participant_id)
        if not participant:
            meeting_ns.abort(404, "Participant not found")

        meeting = Meeting(
            meeting_name=meeting_name,
            scheduled_at=_parse_dt(scheduled_at),
            duration_minutes=duration,
            meeting_link=meeting_link,
            organizer_id=int(get_jwt_identity()),
            participant_id=participant_id,
            status="scheduled"
        )

        db.session.add(meeting)
        db.session.commit()

        try:
            send_meeting_notification_email.delay(meeting.id)
        except Exception:
            pass
        return {"message": "Meeting created successfully"}, 201


# =====================================================
# View My Meetings
# =====================================================

@meeting_ns.route("/my")
class MyMeetingsAPI(Resource):

    @jwt_required()
    def get(self):

        user_id = int(get_jwt_identity())

        _auto_complete_past_meetings()

        meetings = Meeting.query.options(
            selectinload(Meeting.organizer),
            selectinload(Meeting.participant),
        ).filter(
            or_(
                Meeting.organizer_id == user_id,
                Meeting.participant_id == user_id
            )
        ).order_by(Meeting.scheduled_at.desc()).all()

        result = []
        for m in meetings:
            organizer_name = m.organizer.name if m.organizer else "Unknown"
            participant_name = m.participant.name if m.participant else "Unknown"
            # Show the other party's name relative to the requesting user
            if m.organizer_id == user_id:
                counterpart_name = participant_name
            else:
                counterpart_name = organizer_name
            result.append({
                "id": m.id,
                "meeting_name": m.meeting_name,
                "scheduled_at": ensure_utc(m.scheduled_at).isoformat() if m.scheduled_at else None,
                "duration_minutes": m.duration_minutes,
                "status": m.status,
                "meeting_link": m.meeting_link,
                "notes": m.notes or "",
                "organizer_name": organizer_name,
                "participant_name": participant_name,
                "counterpart_name": counterpart_name,
            })

        return {"meetings": result}, 200


# =====================================================
# Cancel Meeting
# =====================================================

@meeting_ns.route("/<int:meeting_id>/cancel")
class CancelMeetingAPI(Resource):

    @meeting_ns.marshal_with(message_response_model)
    @meeting_ns.response(404, "Meeting not found")
    @meeting_ns.response(403, "Unauthorized")
    @jwt_required()
    def put(self, meeting_id):

        meeting = db.session.get(Meeting, meeting_id)

        if not meeting:
            meeting_ns.abort(404, "Meeting not found")

        user_id = int(get_jwt_identity())

        if user_id not in [meeting.organizer_id, meeting.participant_id]:
            meeting_ns.abort(403, "Unauthorized")

        meeting.status = "cancelled"
        db.session.commit()

        return {"message": "Meeting cancelled successfully"}, 200


# =====================================================
# Mark Meeting Complete (Teacher Only)
# =====================================================

@meeting_ns.route("/<int:meeting_id>/complete")
class CompleteMeetingAPI(Resource):

    @meeting_ns.marshal_with(message_response_model)
    @meeting_ns.response(404, "Meeting not found")
    @meeting_ns.response(403, "Unauthorized")
    @jwt_required()
    def put(self, meeting_id):

        if get_jwt().get("role") != "teacher":
            meeting_ns.abort(403, "Only tutor can mark meetings complete")

        meeting = db.session.get(Meeting, meeting_id)

        if not meeting:
            meeting_ns.abort(404, "Meeting not found")

        if meeting.status != "scheduled":
            meeting_ns.abort(400, "Only scheduled meetings can be completed")

        meeting.status = "completed"
        db.session.commit()

        return {"message": "Meeting marked as completed"}, 200


# =====================================================
# Reschedule Meeting (Teacher Only)
# =====================================================

@meeting_ns.route("/<int:meeting_id>/reschedule")
class RescheduleMeetingAPI(Resource):

    @meeting_ns.marshal_with(message_response_model)
    @meeting_ns.response(404, "Meeting not found")
    @meeting_ns.response(403, "Unauthorized")
    @jwt_required()
    def put(self, meeting_id):

        if get_jwt().get("role") != "teacher":
            meeting_ns.abort(403, "Only tutor can reschedule meetings")

        meeting = db.session.get(Meeting, meeting_id)

        if not meeting:
            meeting_ns.abort(404, "Meeting not found")

        if meeting.status != "scheduled":
            meeting_ns.abort(400, "Only scheduled meetings can be rescheduled")

        try:
            data = reschedule_meeting_schema.load(request.get_json() or {})
        except ValidationError as err:
            meeting_ns.abort(400, "Validation error", errors=err.messages)

        meeting.scheduled_at = data["scheduled_at"]

        if "duration_minutes" in data:
            meeting.duration_minutes = data["duration_minutes"]

        db.session.commit()

        return {"message": "Meeting rescheduled successfully"}, 200


# =====================================================
# Add / Update Meeting Notes
# =====================================================

@meeting_ns.route("/<int:meeting_id>/notes")
class MeetingNotesAPI(Resource):

    @meeting_ns.marshal_with(notes_update_response_model)
    @meeting_ns.response(404, "Meeting not found")
    @meeting_ns.response(403, "Unauthorized")
    @jwt_required()
    def put(self, meeting_id):

        meeting = db.session.get(Meeting, meeting_id)

        if not meeting:
            meeting_ns.abort(404, "Meeting not found")

        user_id = int(get_jwt_identity())

        if user_id not in [meeting.organizer_id, meeting.participant_id]:
            meeting_ns.abort(403, "Unauthorized")

        data = request.get_json()
        notes = data.get("notes", "")

        meeting.notes = notes
        db.session.commit()

        return {"message": "Notes updated", "notes": notes}, 200


@meeting_ns.route("/<int:meeting_id>/ai-draft-notes")
class AIMeetingNotesDraftAPI(Resource):

    @meeting_ns.doc(security="Bearer")
    @meeting_ns.response(403, "Only tutor allowed")
    @meeting_ns.response(404, "Meeting not found")
    @jwt_required()
    def post(self, meeting_id):
        """Teacher: draft PTM notes backed by participant/student performance & attendance."""
        if get_jwt().get("role") != "teacher":
            meeting_ns.abort(403, "Only tutor can draft meeting notes with AI")

        meeting = db.session.get(Meeting, meeting_id)
        if not meeting:
            meeting_ns.abort(404, "Meeting not found")

        payload = request.get_json(silent=True) or {}
        bullets = str(payload.get("bullets") or "").strip()

        participant = db.session.get(User, meeting.participant_id) if meeting.participant_id else None
        students_to_summarize = []
        if participant:
            role_name = participant.role.name if participant.role else ""
            if role_name == "parent":
                students_to_summarize = User.query.filter_by(parent_id=participant.id).all()
            else:
                students_to_summarize = [participant]

        student_metrics = []
        for stu in students_to_summarize:
            perf = db.session.get(Performance, stu.id)
            att_total = Attendance.query.filter_by(student_id=stu.id).count()
            att_present = Attendance.query.filter_by(student_id=stu.id, status="present").count()
            student_metrics.append({
                "student_name": stu.name,
                "assignment_average": round(perf.assignment_average or 0, 1) if perf else 0,
                "experiment_average": round(perf.experiment_average or 0, 1) if perf else 0,
                "overall_average": round(perf.overall_average or 0, 1) if perf else 0,
                "attendance_present": att_present,
                "attendance_total": att_total,
            })

        context = {
            "meeting_name": meeting.meeting_name or "Parent-Teacher Meeting",
            "participant_name": participant.name if participant else "Participant",
            "student_metrics": student_metrics,
            "teacher_bullets": bullets,
        }

        def _generate():
            if bullets:
                check_text_safety(bullets)
            return draft_ptm_notes(context)

        return run_ai_with_abort(meeting_ns, _generate), 200

