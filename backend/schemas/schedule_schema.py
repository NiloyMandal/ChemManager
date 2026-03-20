from marshmallow import Schema, fields


class WeeklyScheduleCreateSchema(Schema):
    day = fields.String(required=True)
    time_start = fields.String(required=True)
    time_end = fields.String(load_default=None, allow_none=True)
    subject = fields.String(required=True)
    batch = fields.String(load_default=None, allow_none=True)
    teacher = fields.String(load_default=None, allow_none=True)
    room = fields.String(load_default=None, allow_none=True)
    meeting_link = fields.String(load_default=None, allow_none=True)


class WeeklyScheduleResponseSchema(Schema):
    id = fields.Integer()
    day = fields.String()
    time_start = fields.String()
    time_end = fields.String()
    subject = fields.String()
    batch = fields.String()
    teacher = fields.String()
    room = fields.String()
    meeting_link = fields.String()
    created_at = fields.DateTime()
