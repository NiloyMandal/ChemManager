from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt, get_jwt_identity
from marshmallow import ValidationError as MarshmallowValidationError

from extensions import db
from models.schedule import WeeklySchedule
from models.user import User
from schemas.schedule_schema import (
    WeeklyScheduleCreateSchema,
    WeeklyScheduleResponseSchema,
)

schedule_ns = Namespace("schedule", description="Weekly Schedule APIs")

schedule_create_model = schedule_ns.model("ScheduleCreate", {
    "day": fields.String(required=True),
    "time_start": fields.String(required=True),
    "time_end": fields.String(),
    "subject": fields.String(required=True),
    "batch": fields.String(),
    "teacher": fields.String(),
    "room": fields.String(),
    "meeting_link": fields.String(),
})

schedule_response_model = schedule_ns.model("ScheduleResponse", {
    "id": fields.Integer,
    "day": fields.String,
    "time_start": fields.String,
    "time_end": fields.String,
    "subject": fields.String,
    "batch": fields.String,
    "teacher": fields.String,
    "room": fields.String,
    "meeting_link": fields.String,
    "created_at": fields.DateTime,
})

message_response_model = schedule_ns.model("MessageResponse", {
    "message": fields.String,
})

create_schema = WeeklyScheduleCreateSchema()
response_schema = WeeklyScheduleResponseSchema()

VALID_DAYS = {"Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"}


@schedule_ns.route("")
class ScheduleListAPI(Resource):

    @schedule_ns.doc(security="Bearer")
    @schedule_ns.response(200, "Success", [schedule_response_model])
    @jwt_required()
    def get(self):
        role = get_jwt().get("role")

        if role == "student":
            student = db.session.get(User, int(get_jwt_identity()))
            batch_name = None
            if student and student.class_id and student.coaching_class:
                batch_name = student.coaching_class.class_name
            if batch_name:
                items = WeeklySchedule.query.filter(
                    (WeeklySchedule.batch == batch_name) |
                    (WeeklySchedule.batch == "All Batches") |
                    (WeeklySchedule.batch.is_(None))
                ).order_by(WeeklySchedule.day, WeeklySchedule.time_start).all()
            else:
                items = WeeklySchedule.query.filter(
                    (WeeklySchedule.batch == "All Batches") |
                    (WeeklySchedule.batch.is_(None))
                ).order_by(WeeklySchedule.day, WeeklySchedule.time_start).all()
        elif role == "parent":
            parent = db.session.get(User, int(get_jwt_identity()))
            batch_names = set()
            for c in (parent.children if parent else []):
                if c.class_id and c.coaching_class:
                    batch_names.add(c.coaching_class.class_name)
            if batch_names:
                items = WeeklySchedule.query.filter(
                    (WeeklySchedule.batch.in_(batch_names)) |
                    (WeeklySchedule.batch == "All Batches") |
                    (WeeklySchedule.batch.is_(None))
                ).order_by(WeeklySchedule.day, WeeklySchedule.time_start).all()
            else:
                items = WeeklySchedule.query.filter(
                    (WeeklySchedule.batch == "All Batches") |
                    (WeeklySchedule.batch.is_(None))
                ).order_by(WeeklySchedule.day, WeeklySchedule.time_start).all()
        else:
            items = WeeklySchedule.query.order_by(
                WeeklySchedule.day, WeeklySchedule.time_start
            ).all()

        return response_schema.dump(items, many=True), 200

    @schedule_ns.doc(security="Bearer")
    @schedule_ns.expect(schedule_create_model)
    @schedule_ns.response(201, "Created", schedule_response_model)
    @jwt_required()
    def post(self):
        """Create a schedule entry (teacher only)."""
        if get_jwt().get("role") != "teacher":
            schedule_ns.abort(403, "Only tutor allowed")

        try:
            data = create_schema.load(request.get_json())
        except MarshmallowValidationError as err:
            schedule_ns.abort(400, "Validation error", errors=err.messages)
        if data["day"] not in VALID_DAYS:
            schedule_ns.abort(400, f"Invalid day. Must be one of: {', '.join(sorted(VALID_DAYS))}")

        entry = WeeklySchedule(
            day=data["day"],
            time_start=data["time_start"],
            time_end=data.get("time_end"),
            subject=data["subject"],
            batch=data.get("batch"),
            teacher=data.get("teacher"),
            room=data.get("room"),
            meeting_link=data.get("meeting_link"),
        )
        db.session.add(entry)
        db.session.commit()
        return response_schema.dump(entry), 201


@schedule_ns.route("/<int:entry_id>")
class ScheduleEntryAPI(Resource):

    @schedule_ns.doc(security="Bearer")
    @schedule_ns.response(200, "Success", schedule_response_model)
    @jwt_required()
    def put(self, entry_id):
        """Update a schedule entry (teacher only)."""
        if get_jwt().get("role") != "teacher":
            schedule_ns.abort(403, "Only tutor allowed")

        entry = db.session.get(WeeklySchedule, entry_id)
        if not entry:
            schedule_ns.abort(404, "Schedule entry not found")
        data = request.get_json()

        for field in ("day", "time_start", "time_end", "subject", "batch", "teacher", "room", "meeting_link"):
            if field in data:
                if field == "day" and data[field] not in VALID_DAYS:
                    schedule_ns.abort(400, "Invalid day")
                setattr(entry, field, data[field])

        db.session.commit()
        return response_schema.dump(entry), 200

    @schedule_ns.doc(security="Bearer")
    @schedule_ns.response(200, "Success", message_response_model)
    @jwt_required()
    def delete(self, entry_id):
        """Delete a schedule entry (teacher only)."""
        if get_jwt().get("role") != "teacher":
            schedule_ns.abort(403, "Only tutor allowed")

        entry = db.session.get(WeeklySchedule, entry_id)
        if not entry:
            schedule_ns.abort(404, "Schedule entry not found")
        db.session.delete(entry)
        db.session.commit()
        return {"message": "Schedule entry deleted"}, 200
