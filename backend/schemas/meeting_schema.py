from marshmallow import Schema, fields, validate


class CreateMeetingSchema(Schema):
    meeting_name = fields.String(required=True)
    scheduled_at = fields.DateTime(required=True)
    participant_id = fields.Integer(required=True)
    meeting_link = fields.Url(required=False)


class MeetingSchema(Schema):
    id = fields.Integer()
    meeting_name = fields.String()
    scheduled_at = fields.DateTime()
    meeting_link = fields.String()
    organizer_id = fields.Integer()
    participant_id = fields.Integer()
    created_at = fields.DateTime()


class MeetingCollectionSchema(Schema):
    meetings = fields.List(fields.Nested(MeetingSchema))
