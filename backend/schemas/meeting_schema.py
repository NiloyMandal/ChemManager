from marshmallow import Schema, fields, validate, validates_schema, ValidationError


class CreateMeetingSchema(Schema):
    meeting_name = fields.String(required=True, validate=validate.Length(min=1, max=120))
    scheduled_at = fields.DateTime(required=True)
    participant_id = fields.Integer(required=True)
    meeting_link = fields.Url(required=False)
    duration_minutes = fields.Integer(required=False, validate=validate.Range(min=1))


class MeetingSchema(Schema):
    id = fields.Integer()
    meeting_name = fields.String()
    scheduled_at = fields.DateTime()
    meeting_link = fields.String()
    organizer_id = fields.Integer()
    participant_id = fields.Integer()
    status = fields.String()
    duration_minutes = fields.Integer()
    notes = fields.String(allow_none=True)
    created_at = fields.DateTime()


class MeetingCollectionSchema(Schema):
    meetings = fields.List(fields.Nested(MeetingSchema))


class CreateAvailabilitySchema(Schema):
    available_from = fields.DateTime(required=True)
    available_to = fields.DateTime(required=True)

    @validates_schema
    def validate_times(self, data, **kwargs):
        """Ensure available_from < available_to."""
        if data.get("available_from") and data.get("available_to"):
            if data["available_from"] >= data["available_to"]:
                raise ValidationError("available_from must be before available_to")


class BookMeetingSchema(Schema):
    slot_id = fields.Integer(required=True)
    meeting_name = fields.String(required=True, validate=validate.Length(min=1, max=120))
    meeting_link = fields.Url(required=False, allow_none=True)


class RescheduleMeetingSchema(Schema):
    scheduled_at = fields.DateTime(required=True)
    duration_minutes = fields.Integer(required=False, validate=validate.Range(min=1))
