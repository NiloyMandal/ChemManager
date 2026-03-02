from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from sqlalchemy import or_

from extensions import db
from models import Meeting
from models.meeting import TutorAvailability
from schemas.meeting_schema import (
    CreateMeetingSchema,
    MeetingSchema,
    MeetingCollectionSchema
)

meeting_ns = Namespace("meetings", description="Meeting Scheduling APIs")

# =====================================================
# RESTX MODELS (Documentation Only)
# =====================================================

availability_model = meeting_ns.model("Availability", {
    "id": fields.Integer,
    "tutor_id": fields.Integer,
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
    "meeting_link": fields.String
})

meeting_list_response_model = meeting_ns.model("MeetingListResponse", {
    "meetings": fields.List(fields.Nested(meeting_model))
})

message_response_model = meeting_ns.model("MessageResponse", {
    "message": fields.String
})

# =====================================================
# Marshmallow Schemas
# =====================================================

create_meeting_schema = CreateMeetingSchema()
meeting_schema = MeetingSchema()
meeting_collection_schema = MeetingCollectionSchema()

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
            return {"message": "Only tutor can create availability slots"}, 403

        data = request.get_json()

        available_from = data.get("available_from")
        available_to = data.get("available_to")

        if not available_from or not available_to:
            return {"message": "available_from and available_to required"}, 400

        slot = TutorAvailability(
            tutor_id=int(get_jwt_identity()),
            available_from=available_from,
            available_to=available_to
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

        slots = TutorAvailability.query.filter_by(is_booked=False).all()

        result = []
        for s in slots:
            result.append({
                "id": s.id,
                "tutor_id": s.tutor_id,
                "available_from": s.available_from,
                "available_to": s.available_to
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

        data = request.get_json()
        slot_id = data.get("slot_id")
        meeting_name = data.get("meeting_name")
        meeting_link = data.get("meeting_link")

        if not slot_id or not meeting_name:
            return {"message": "slot_id and meeting_name required"}, 400

        slot = TutorAvailability.query.get(slot_id)

        if not slot or slot.is_booked:
            return {"message": "Invalid or already booked slot"}, 400

        meeting = Meeting(
            meeting_name=meeting_name,
            scheduled_at=slot.available_from,
            duration_minutes=15,
            meeting_link=meeting_link,
            organizer_id=int(get_jwt_identity()),
            participant_id=slot.tutor_id,
            status="scheduled"
        )

        slot.is_booked = True

        db.session.add(meeting)
        db.session.commit()

        return {"message": "Meeting booked successfully"}, 201


# =====================================================
# Tutor Directly Schedule Meeting
# =====================================================

@meeting_ns.route("/")
class CreateMeetingAPI(Resource):

    @meeting_ns.expect(create_meeting_model)
    @meeting_ns.marshal_with(message_response_model, code=201)
    @meeting_ns.response(403, "Only tutor can create meetings directly")
    @meeting_ns.response(400, "Required fields missing")
    @jwt_required()
    def post(self):

        if get_jwt().get("role") != "teacher":
            return {"message": "Only tutor can create meetings directly"}, 403

        data = request.get_json()

        meeting_name = data.get("meeting_name")
        scheduled_at = data.get("scheduled_at")
        participant_id = data.get("participant_id")
        meeting_link = data.get("meeting_link")
        duration = data.get("duration_minutes", 15)

        if not meeting_name or not scheduled_at or not participant_id:
            return {"message": "Required fields missing"}, 400

        meeting = Meeting(
            meeting_name=meeting_name,
            scheduled_at=scheduled_at,
            duration_minutes=duration,
            meeting_link=meeting_link,
            organizer_id=int(get_jwt_identity()),
            participant_id=participant_id,
            status="scheduled"
        )

        db.session.add(meeting)
        db.session.commit()

        return {"message": "Meeting created successfully"}, 201


# =====================================================
# View My Meetings
# =====================================================

@meeting_ns.route("/my")
class MyMeetingsAPI(Resource):

    @meeting_ns.marshal_with(meeting_list_response_model)
    @jwt_required()
    def get(self):

        user_id = int(get_jwt_identity())

        meetings = Meeting.query.filter(
            or_(
                Meeting.organizer_id == user_id,
                Meeting.participant_id == user_id
            )
        ).all()

        result = []
        for m in meetings:
            result.append({
                "id": m.id,
                "meeting_name": m.meeting_name,
                "scheduled_at": m.scheduled_at,
                "duration_minutes": m.duration_minutes,
                "status": m.status,
                "meeting_link": m.meeting_link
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

        meeting = Meeting.query.get(meeting_id)

        if not meeting:
            return {"message": "Meeting not found"}, 404

        user_id = int(get_jwt_identity())

        if user_id not in [meeting.organizer_id, meeting.participant_id]:
            return {"message": "Unauthorized"}, 403

        meeting.status = "cancelled"
        db.session.commit()

        return {"message": "Meeting cancelled successfully"}, 200

