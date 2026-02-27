from flask import request
from flask_restx import Namespace, Resource
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from sqlalchemy import or_

from extensions import db
from models import Meeting, TutorAvailability


meeting_ns = Namespace("meetings", description="Meeting Scheduling APIs")


# ---------------------------------------------------
# 1️⃣ Create Tutor Availability Slot (Teacher Only)
# ---------------------------------------------------
@meeting_ns.route("/availability")
class CreateAvailabilityAPI(Resource):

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
            tutor_id=get_jwt_identity(),
            available_from=available_from,
            available_to=available_to
        )

        db.session.add(slot)
        db.session.commit()

        return {"message": "Availability slot created successfully"}, 201


# ---------------------------------------------------
# 2️⃣ List Available Slots (Parent / Student)
# ---------------------------------------------------
@meeting_ns.route("/availability/list")
class ListAvailabilityAPI(Resource):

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


# ---------------------------------------------------
# 3️⃣ Book Meeting (Parent or Student)
# ---------------------------------------------------
@meeting_ns.route("/book")
class BookMeetingAPI(Resource):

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
            organizer_id=get_jwt_identity(),
            participant_id=slot.tutor_id,
            status="scheduled"
        )

        slot.is_booked = True

        db.session.add(meeting)
        db.session.commit()

        return {"message": "Meeting booked successfully"}, 201


# ---------------------------------------------------
# 4️⃣ Tutor Directly Schedule Meeting (Tutor → Parent)
# ---------------------------------------------------
@meeting_ns.route("/")
class CreateMeetingAPI(Resource):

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
            organizer_id=get_jwt_identity(),
            participant_id=participant_id,
            status="scheduled"
        )

        db.session.add(meeting)
        db.session.commit()

        return {"message": "Meeting created successfully"}, 201


# ---------------------------------------------------
# 5️⃣ View My Meetings (All Roles)
# ---------------------------------------------------
@meeting_ns.route("/my")
class MyMeetingsAPI(Resource):

    @jwt_required()
    def get(self):

        user_id = get_jwt_identity()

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


# ---------------------------------------------------
# 6️⃣ Cancel Meeting (Soft Delete – Everyone Allowed)
# ---------------------------------------------------
@meeting_ns.route("/<int:meeting_id>/cancel")
class CancelMeetingAPI(Resource):

    @jwt_required()
    def put(self, meeting_id):

        meeting = Meeting.query.get(meeting_id)

        if not meeting:
            return {"message": "Meeting not found"}, 404

        user_id = get_jwt_identity()

        if user_id not in [meeting.organizer_id, meeting.participant_id]:
            return {"message": "Unauthorized"}, 403

        meeting.status = "cancelled"

        db.session.commit()

        return {"message": "Meeting cancelled successfully"}, 200
