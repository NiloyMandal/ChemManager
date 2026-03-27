from marshmallow import Schema, fields, validate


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
